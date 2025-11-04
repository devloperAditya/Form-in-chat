/**
 * Chat routes: /chat/turn and /chat/submit
 */
import * as functions from "firebase-functions";
import { logger } from "../services/logger";
import { getFirestore, verifyAuthToken } from "../services/firebase";
import {
  ensureSession,
  saveMessage,
  getMessages,
  getSlots,
  upsertSlot,
  updateSessionMetadata,
  updateSessionTimestamp,
} from "../services/session";
import { detectSlotsWithRules } from "../detectors/rules";
import { extractIntentAndSlots, buildSystemPromptWithSlots, trimHistory, generateContinuation } from "../llm";
import { ClaudeMessage } from "../bedrock";
import { generateFormSpec } from "../services/formGenerator";
import { validateConfigOrThrow } from "../env";
import { Slot, Message, FormField } from "../../../shared/zodTypes";
import { z } from "zod";

/**
 * Sets CORS headers on response
 * Call this before sending any response (including errors)
 */
function setCorsHeaders(res: functions.Response): void {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.set("Access-Control-Max-Age", "3600");
}

/**
 * POST /chat/turn
 * Processes a user message and returns response with optional form
 */
export const chatTurn = functions.https.onRequest(async (req, res) => {
  // Set CORS headers FIRST - before any other operations
  setCorsHeaders(res);
  
  // Handle OPTIONS preflight request
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  // Validate config at runtime (not deployment time)
  validateConfigOrThrow();
  
  // Enable CORS logging
  console.log("=== CHAT TURN REQUEST ===");
  console.log("Method:", req.method);
  console.log("Body:", JSON.stringify(req.body, null, 2));

  if (req.method !== "POST") {
    setCorsHeaders(res);
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  // Verify authentication
  const authHeader = req.headers.authorization;
  const user = await verifyAuthToken(authHeader);
  
  if (!user) {
    setCorsHeaders(res);
    res.status(401).json({ error: "Unauthorized. Please sign in to continue." });
    return;
  }

  try {
    const { message, sessionId } = z
      .object({
        message: z.string().min(1),
        sessionId: z.string().optional(),
      })
      .parse(req.body);
      
    console.log("Parsed message:", message);
    console.log("Parsed sessionId:", sessionId);
    console.log("Authenticated user:", user.uid);

    // Use authenticated user ID
    const userId = user.uid;

    // Ensure session exists
    const actualSessionId =
      sessionId || `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    await ensureSession(actualSessionId, userId);

    // Save user message
    await saveMessage(actualSessionId, "user", message);
    await updateSessionTimestamp(actualSessionId);

    // Step 1: Rules-based detection (cheap)
    const rulesResult = detectSlotsWithRules(message);
    logger.debug("Rules detection:", rulesResult);

    // Step 2: Get existing slots and conversation history for context
    const existingSlots = await getSlots(actualSessionId);
    const existingSlotMap = new Map(
      existingSlots.map((s) => [s.name, s])
    );
    
    console.log("Existing slots in database:", existingSlots.map(s => ({ name: s.name, value: s.value })));

    // Get conversation history for context-aware extraction
    const history = await getMessages(actualSessionId, 20); // Get more history for better context
    const conversationHistory = history
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    // Step 3: Bedrock extraction with conversation history
    let extraction;
    try {
      extraction = await extractIntentAndSlots(
        message,
        existingSlots.map(s => ({
          name: s.name,
          type: s.type as any,
          required: false,
          confidence: s.confidence,
          detectedValue: s.value,
        })),
        conversationHistory
      );
      console.log("Bedrock extraction result:", JSON.stringify({
        intent: extraction.intent,
        slots: extraction.slots.map(s => ({
          name: s.name,
          type: s.type,
          required: s.required,
          detectedValue: s.detectedValue,
          confidence: s.confidence
        }))
      }, null, 2));
    } catch (error) {
      logger.error("Bedrock extraction failed, using rules only", error);
      console.error("Bedrock extraction error:", error);
      extraction = {
        intent: "unknown",
        slots: rulesResult.slots,
      };
    }

    // Merge rules and LLM results (rules > model when confident)
    const mergedSlots = new Map<string, Slot>();
    for (const slot of extraction.slots) {
      mergedSlots.set(slot.name, slot);
    }
    for (const ruleSlot of rulesResult.slots) {
      if (ruleSlot.confidence >= 0.85) {
        // High-confidence rules override
        mergedSlots.set(ruleSlot.name, ruleSlot);
      } else {
        // Merge if not already present
        if (!mergedSlots.has(ruleSlot.name)) {
          mergedSlots.set(ruleSlot.name, ruleSlot);
        }
      }
    }

    // Update session intent
    await updateSessionMetadata(actualSessionId, extraction.intent);

    // Step 4: Check for missing required slots
    // Trust the LLM's extraction - no hardcoded logic
    const allSlots = Array.from(mergedSlots.values());
    console.log("=== SLOT EXTRACTION DEBUG ===");
    console.log("Intent:", extraction.intent);
    console.log("User message:", message);
    console.log("All merged slots:", JSON.stringify(allSlots.map(s => ({
      name: s.name,
      type: s.type,
      required: s.required,
      detectedValue: s.detectedValue,
      existingSlot: existingSlotMap.has(s.name),
      existingValue: existingSlotMap.get(s.name)?.value
    })), null, 2));
    
    // Filter missing required slots - only include slots that:
    // 1. Are marked as required by the LLM
    // 2. Don't have a detected value in the current message
    // 3. Don't already exist in the database with a value
    const missingRequiredSlots = allSlots.filter((slot) => {
      if (!slot.required) {
        return false; // Not required
      }
      
      // Check if slot has a detected value in current extraction
      if (slot.detectedValue !== null && slot.detectedValue !== undefined) {
        return false; // Already detected in this message
      }
      
      // Check if slot already exists in database with a value
      const existingSlot = existingSlotMap.get(slot.name);
      if (existingSlot && existingSlot.value !== null && existingSlot.value !== undefined) {
        // Check if the value is actually meaningful (not empty string, empty object, etc.)
        const value = existingSlot.value;
        if (typeof value === "string" && value.trim() !== "") {
          return false; // Already has a value
        }
        if (typeof value === "object" && value !== null) {
          if (Array.isArray(value) && value.length > 0) {
            return false; // Already has a value
          }
          if (!Array.isArray(value) && Object.keys(value).length > 0) {
            // Check dateRange objects specifically
            if ("start" in value && "end" in value) {
              const dr = value as { start: string; end: string };
              if (dr.start && dr.end && dr.start.trim() !== "" && dr.end.trim() !== "") {
                return false; // Already has a complete date range
              }
            } else {
              return false; // Has other meaningful object data
            }
          }
        }
        if (typeof value === "number" || typeof value === "boolean") {
          return false; // Already has a value
        }
      }
      
      return true; // This slot is required and missing
    });
    
    console.log("Missing required slots count:", missingRequiredSlots.length);
    console.log("Missing required slots:", JSON.stringify(missingRequiredSlots.map(s => ({ name: s.name, type: s.type, reason: s.reason })), null, 2));
    console.log("=== END DEBUG ===");

    // Persist extracted/prefilled slots
    for (const slot of allSlots) {
      if (slot.detectedValue) {
        await upsertSlot(actualSessionId, {
          name: slot.name,
          type: slot.type,
          value: slot.detectedValue,
          confidence: slot.confidence,
          ts: new Date(),
        });
      }
    }

    // Get updated slots
    const updatedSlots = await getSlots(actualSessionId);

    if (missingRequiredSlots.length > 0) {
      console.log("✓ Form generation path - has missing required slots");
      // Generate form
      const formSpec = generateFormSpec(missingRequiredSlots);
      logger.info("Generated form spec with fields:", formSpec.fields.map((f: FormField) => f.name));
      console.log("Generated form spec:", JSON.stringify(formSpec, null, 2));
      
      // Use LLM to generate a natural message asking for missing information
      // This makes the conversation more natural and contextual
      const slotSummary = missingRequiredSlots.map(s => ({
        name: s.name,
        reason: s.reason || `Need ${s.name} to proceed`,
        type: s.type
      }));
      
      // Generate a natural assistant message asking for the missing information
      const continuationPrompt = buildSystemPromptWithSlots(
        extraction.intent,
        updatedSlots.map(s => ({ name: s.name, value: s.value })),
        missingRequiredSlots.map(s => ({ name: s.name, reason: s.reason, type: s.type }))
      );
      
      const askForInfoMessage = `Generate a friendly, natural message asking for the missing information. Reference the missing fields and their reasons when appropriate. Make it sound like a natural conversation, not a form.`;
      
      let assistantMessage: string;
      try {
        let trimmedHistory = trimHistory(conversationHistory, 6);
        
        // Ensure history starts with user message (Bedrock requirement)
        if (trimmedHistory.length > 0 && trimmedHistory[0].role !== "user") {
          const firstUserIndex = trimmedHistory.findIndex(m => m.role === "user");
          if (firstUserIndex > 0) {
            trimmedHistory = trimmedHistory.slice(firstUserIndex);
          } else if (firstUserIndex === -1) {
            // No user messages - shouldn't happen, but add fallback
            trimmedHistory = [{ role: "user" as const, content: message }];
          }
        }
        
        assistantMessage = await generateContinuation(
          continuationPrompt + "\n\n" + askForInfoMessage,
          trimmedHistory.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }))
        );
      } catch (error) {
        logger.error("Failed to generate natural message, using fallback", error);
        // Fallback to a simple message
        assistantMessage = missingRequiredSlots.length === 1
          ? `I need to know ${missingRequiredSlots[0].name}${missingRequiredSlots[0].reason ? ` (${missingRequiredSlots[0].reason})` : ''} to help you.`
          : `I need a few more details to help you: ${missingRequiredSlots.map(s => s.name).join(", ")}.`;
      }

      await saveMessage(actualSessionId, "assistant", assistantMessage);

      const messages: Message[] = [
        { role: "assistant", content: assistantMessage },
      ];

      // Ensure form spec has fields
      if (!formSpec.fields || formSpec.fields.length === 0) {
        logger.error("Form spec has no fields!", formSpec);
        console.error("ERROR: Form spec has no fields:", formSpec);
      }
      
      const response = {
        messages,
        form: { spec: formSpec },
        sessionId: actualSessionId,
      };
      
      // Verify response structure before sending
      logger.info("Sending response with form, formId:", formSpec.formId, "fields:", formSpec.fields.length);
      console.log("=== RESPONSE DEBUG ===");
      console.log("Response object:", JSON.stringify(response, null, 2));
      console.log("Form in response:", !!response.form);
      console.log("Form spec in response:", !!response.form?.spec);
      console.log("Form fields:", response.form?.spec?.fields?.length || 0);
      console.log("=== END RESPONSE DEBUG ===");
      
      // Double-check the form is in the response
      if (!response.form || !response.form.spec) {
        logger.error("ERROR: Form missing from response object!");
        console.error("CRITICAL ERROR: Form missing from response!");
      }
      
      res.status(200).json(response);
      return;
    }
    
    logger.warn("No missing required slots - generating continuation instead");
    console.log("✗ No missing required slots - going to continuation path");
    console.log("This means form will NOT be generated");

    // All required slots filled - continue conversation naturally
    // Use the conversation history we already fetched
    const trimmedHistory = trimHistory(conversationHistory, 12); // Use more history for better context

    const slotContext = updatedSlots.map((s) => ({
      name: s.name,
      value: s.value,
    }));

    const systemPrompt = buildSystemPromptWithSlots(
      extraction.intent,
      slotContext
    );

    const continuation = await generateContinuation(
      systemPrompt,
      trimmedHistory.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }))
    );

    // SELF-HEALING: Analyze the assistant response to see if it's asking for information
    // that could be collected via form fields. If so, extract those as slots and generate a form.
    console.log("=== SELF-HEALING CHECK ===");
    console.log("Assistant response:", continuation.substring(0, 200));
    
    // Check if the response contains questions asking for information
    const questionPatterns = [
      /what is your/i,
      /what.*(?:budget|price|cost)/i,
      /where.*(?:location|address|destination)/i,
      /when.*(?:date|time)/i,
      /how many.*(?:guests|people|travelers)/i,
      /which.*(?:type|preference|option)/i,
      /do you (?:prefer|need|want)/i,
      /are there.*(?:amenities|features|requirements)/i,
    ];
    
    const containsQuestions = questionPatterns.some(pattern => pattern.test(continuation));
    const hasQuestions = continuation.includes("?") && (
      continuation.toLowerCase().includes("budget") ||
      continuation.toLowerCase().includes("location") ||
      continuation.toLowerCase().includes("date") ||
      continuation.toLowerCase().includes("guests") ||
      continuation.toLowerCase().includes("preference") ||
      continuation.toLowerCase().includes("amenities") ||
      continuation.toLowerCase().includes("accommodation") ||
      continuation.toLowerCase().includes("type")
    );
    
    if (hasQuestions || containsQuestions) {
      console.log("✓ Assistant response contains questions - attempting self-healing slot extraction");
      
      try {
        // Re-extract slots with emphasis on the assistant's questions
        const selfHealingPrompt = `The assistant just asked the user for information. Analyze the assistant's message and extract slots for any information being requested.

Assistant message: "${continuation}"

Extract slots for ALL information the assistant is asking about. Be comprehensive - if the assistant asks about budget, location, dates, guests, accommodation type, amenities, etc., extract those as slots.

User's original intent: ${extraction.intent}

Current slots: ${JSON.stringify(updatedSlots.map(s => ({ name: s.name, value: s.value })))}

Extract slots for any missing information that the assistant is requesting.`;
        
        const selfHealingMessages: ClaudeMessage[] = [
          { role: "user", content: message },
          { role: "assistant", content: continuation },
          { role: "user", content: selfHealingPrompt }
        ];
        
        const healingExtraction = await extractIntentAndSlots(
          selfHealingPrompt,
          updatedSlots.map(s => ({ 
            name: s.name, 
            type: s.type, 
            required: true, // Default to required for healing
            confidence: 1.0,
            detectedValue: s.value 
          })),
          conversationHistory
        );
        
        console.log("Self-healing extraction result:", JSON.stringify(healingExtraction.slots.map(s => ({ name: s.name, required: s.required, detectedValue: s.detectedValue })), null, 2));
        
        // Merge healing slots with existing slots
        const healingSlotMap = new Map(healingExtraction.slots.map(s => [s.name, s]));
        const mergedHealingSlots = Array.from(healingSlotMap.values());
        
        // Check for missing required slots from healing extraction
        const missingFromHealing = mergedHealingSlots.filter((slot) => {
          if (!slot.required) return false;
          if (slot.detectedValue !== null && slot.detectedValue !== undefined) return false;
          const existingSlot = existingSlotMap.get(slot.name);
          if (existingSlot && existingSlot.value !== null && existingSlot.value !== undefined) return false;
          return true;
        });
        
        if (missingFromHealing.length > 0) {
          console.log(`✓ Self-healing found ${missingFromHealing.length} missing required slots:`, missingFromHealing.map(s => s.name));
          
          // Persist the new slots
          for (const slot of mergedHealingSlots) {
            if (slot.detectedValue) {
              await upsertSlot(actualSessionId, {
                name: slot.name,
                type: slot.type,
                value: slot.detectedValue,
                confidence: slot.confidence,
                ts: new Date(),
              });
            }
          }
          
          // Generate form with self-healed slots
          const healingFormSpec = generateFormSpec(missingFromHealing);
          const healingContinuationPrompt = buildSystemPromptWithSlots(
            extraction.intent,
            updatedSlots.map(s => ({ name: s.name, value: s.value })),
            missingFromHealing.map(s => ({ name: s.name, reason: s.reason, type: s.type }))
          );
          
          await saveMessage(actualSessionId, "assistant", continuation);
          
          const messages: Message[] = [
            { role: "assistant", content: continuation },
          ];
          
          res.status(200).json({
            messages,
            form: { spec: healingFormSpec },
            sessionId: actualSessionId,
          });
          return;
        } else {
          console.log("✗ Self-healing didn't find additional missing slots");
        }
      } catch (error) {
        console.error("Self-healing extraction failed:", error);
        // Continue with normal flow
      }
    } else {
      console.log("✗ Assistant response doesn't contain obvious questions - skipping self-healing");
    }
    console.log("=== END SELF-HEALING CHECK ===");

    await saveMessage(actualSessionId, "assistant", continuation);

    const messages: Message[] = [
      { role: "assistant", content: continuation },
    ];

    res.status(200).json({
      messages,
      sessionId: actualSessionId,
    });
  } catch (error) {
    logger.error("Error in chatTurn", error);
    // Ensure CORS headers are set even on error
    setCorsHeaders(res);
    res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /chat/submit
 * Submits form data and continues conversation
 */
export const chatSubmit = functions.https.onRequest(async (req, res) => {
  // Set CORS headers FIRST - before any other operations
  setCorsHeaders(res);
  
  // Handle OPTIONS preflight request
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  // Validate config at runtime (not deployment time)
  validateConfigOrThrow();

  if (req.method !== "POST") {
    setCorsHeaders(res);
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  // Verify authentication
  const authHeader = req.headers.authorization;
  const user = await verifyAuthToken(authHeader);
  
  if (!user) {
    setCorsHeaders(res);
    res.status(401).json({ error: "Unauthorized. Please sign in to continue." });
    return;
  }

  try {
    const { sessionId, data } = z
      .object({
        sessionId: z.string(),
        data: z.record(z.unknown()),
      })
      .parse(req.body);

    const userId = user.uid;

    // Validate session exists
    await ensureSession(sessionId, userId);

    // Get existing slots to validate against
    const existingSlots = await getSlots(sessionId);
    const slotMap = new Map(existingSlots.map((s) => [s.name, s]));

    // Upsert submitted slot values
    console.log("=== CHAT SUBMIT DEBUG ===");
    console.log("Received data:", JSON.stringify(data, null, 2));
    for (const [name, value] of Object.entries(data)) {
      const existing = slotMap.get(name);
      console.log(`Upserting slot: ${name}, value:`, JSON.stringify(value), "type:", existing?.type || "freeText");
      await upsertSlot(sessionId, {
        name,
        type: existing?.type || "freeText",
        value,
        confidence: 1.0, // User-provided = high confidence
        ts: new Date(),
      });
    }

    await updateSessionTimestamp(sessionId);

    // Save a message indicating form submission (generic, not trip-specific)
    // IMPORTANT: Save this BEFORE getting history so it's included in the conversation
    const formSubmissionMessage = "I've completed the form with the requested information.";
    await saveMessage(sessionId, "user", formSubmissionMessage);

    // Continue conversation with updated slots - use more history for better context
    // Get history AFTER saving the user message so it includes the latest user message
    const history = await getMessages(sessionId, 20);
    const conversationHistory = history
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    
    // Use more history for better context continuity
    // Ensure history starts with a user message (Bedrock requirement)
    let trimmedHistory = trimHistory(conversationHistory, 12);
    
    // Safety check: if history starts with assistant, filter it
    if (trimmedHistory.length > 0 && trimmedHistory[0].role !== "user") {
      console.warn("WARNING: Conversation history starts with assistant message, filtering...");
      // Find the first user message
      const firstUserIndex = trimmedHistory.findIndex(m => m.role === "user");
      if (firstUserIndex > 0) {
        trimmedHistory = trimmedHistory.slice(firstUserIndex);
      } else if (firstUserIndex === -1) {
        // No user messages found - this shouldn't happen, but add one
        console.error("ERROR: No user messages in history! Adding fallback.");
        trimmedHistory = [{ role: "user" as const, content: formSubmissionMessage }];
      }
    }

    const updatedSlots = await getSlots(sessionId);
    console.log("Updated slots from database:", JSON.stringify(updatedSlots.map(s => ({ name: s.name, value: s.value, type: s.type })), null, 2));
    
    // Filter to only include slots that have actual values
    const slotContext = updatedSlots
      .filter((s) => {
        const value = s.value;
        // Exclude null, undefined
        if (value === null || value === undefined) return false;
        
        // For strings, exclude empty strings
        if (typeof value === "string" && value.trim() === "") return false;
        
        // For objects (like dateRange), check if it has meaningful properties
        if (typeof value === "object" && !Array.isArray(value)) {
          const keys = Object.keys(value);
          if (keys.length === 0) return false;
          
          // For dateRange objects, ensure both start and end are present and non-empty
          if ("start" in value && "end" in value) {
            const dateRange = value as { start: string; end: string };
            return dateRange.start && dateRange.start.trim() !== "" && 
                   dateRange.end && dateRange.end.trim() !== "";
          }
          
          // For other objects, just check if it has any non-empty values
          return Object.values(value).some(v => 
            v !== null && v !== undefined && (typeof v !== "string" || v.trim() !== "")
          );
        }
        
        // For arrays, check if not empty
        if (Array.isArray(value)) {
          return value.length > 0;
        }
        
        // For other types (number, boolean), include them
        return true;
      })
      .map((s) => ({
        name: s.name,
        value: s.value,
      }));
    
    console.log("Slot context for LLM (filtered):", JSON.stringify(slotContext, null, 2));
    console.log("=== END CHAT SUBMIT DEBUG ===");

    // Get intent from session
    const sessionDoc = await getFirestore()
      .collection("sessions")
      .doc(sessionId)
      .get();
    const intent = sessionDoc.data()?.intent;

    const systemPrompt = buildSystemPromptWithSlots(intent, slotContext, undefined);
    console.log("System prompt for LLM:", systemPrompt);

    // Prepare messages for LLM - ensure they're valid ClaudeMessage format
    let messagesForLLM = trimmedHistory.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));
    
    // Debug logging BEFORE validation
    console.log("=== CHAT SUBMIT - MESSAGES DEBUG ===");
    console.log("Messages BEFORE validation:", JSON.stringify(messagesForLLM.map(m => ({ role: m.role, content: m.content.substring(0, 50) + "..." })), null, 2));
    console.log("First message role BEFORE validation:", messagesForLLM.length > 0 ? messagesForLLM[0].role : "empty");
    console.log("Total messages:", messagesForLLM.length);
    
    // CRITICAL: Ensure first message is always "user" - Bedrock requirement
    // Remove leading assistant messages until we find a user message
    while (messagesForLLM.length > 0 && messagesForLLM[0].role !== "user") {
      console.warn(`Removing leading ${messagesForLLM[0].role} message`);
      messagesForLLM.shift();
    }
    
    // If no user messages found, add a fallback user message
    if (messagesForLLM.length === 0) {
      console.error("ERROR: No user messages found after filtering! Adding fallback.");
      messagesForLLM = [{ role: "user" as const, content: formSubmissionMessage }];
    }
    
    // Final validation - ensure first message is user
    if (messagesForLLM[0].role !== "user") {
      console.error("CRITICAL ERROR: First message is still not 'user' after validation!");
      // Force fix by prepending a user message
      messagesForLLM.unshift({ role: "user" as const, content: formSubmissionMessage });
    }
    
    console.log("Messages AFTER validation:", JSON.stringify(messagesForLLM.map(m => ({ role: m.role, content: m.content.substring(0, 50) + "..." })), null, 2));
    console.log("First message role AFTER validation:", messagesForLLM[0]?.role);
    console.log("=== END MESSAGES DEBUG ===");

    const continuation = await generateContinuation(
      systemPrompt,
      messagesForLLM
    );

    await saveMessage(sessionId, "assistant", continuation);

    const messages: Message[] = [
      { role: "assistant", content: continuation },
    ];

    res.status(200).json({
      messages,
      sessionId,
    });
  } catch (error) {
    logger.error("Error in chatSubmit", error);
    // Ensure CORS headers are set even on error
    setCorsHeaders(res);
    res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * GET /chat/history
 * Retrieves session history
 */
export const chatHistory = functions.https.onRequest(async (req, res) => {
  // Set CORS headers FIRST - before any other operations
  setCorsHeaders(res);
  
  // Handle OPTIONS preflight request
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  // Validate config at runtime (not deployment time)
  validateConfigOrThrow();

  if (req.method !== "GET") {
    setCorsHeaders(res);
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  // Verify authentication
  const authHeader = req.headers.authorization;
  const user = await verifyAuthToken(authHeader);
  
  if (!user) {
    setCorsHeaders(res);
    res.status(401).json({ error: "Unauthorized. Please sign in to continue." });
    return;
  }

  try {
    const sessionId = req.query.sessionId as string;
    if (!sessionId) {
      setCorsHeaders(res);
      res.status(400).json({ error: "Missing sessionId" });
      return;
    }

    const userId = user.uid;

    await ensureSession(sessionId, userId);

    const { getSessionHistory } = await import("../services/session");
    const history = await getSessionHistory(sessionId);

    res.status(200).json(history);
  } catch (error) {
    logger.error("Error in chatHistory", error);
    // Ensure CORS headers are set even on error
    setCorsHeaders(res);
    res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
});
