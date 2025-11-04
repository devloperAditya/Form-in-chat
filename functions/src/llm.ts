/**
 * LLM extraction and continuation helpers
 */
import { ExtractionSchema, Slot } from "../../shared/zodTypes";
import { invokeClaudeJSON, invokeClaude, ClaudeMessage } from "./bedrock";

/**
 * Ensures messages array meets Bedrock requirements:
 * 1. First message must be "user"
 * 2. Messages must alternate between "user" and "assistant"
 * Removes leading assistant messages and fixes alternation issues
 */
function ensureMessagesStartWithUser(messages: ClaudeMessage[]): ClaudeMessage[] {
  if (messages.length === 0) {
    // If empty, return a minimal user message
    return [{ role: "user", content: "Continue the conversation." }];
  }
  
  // Create a copy to avoid mutating the original
  let validMessages = [...messages];
  
  // Remove leading assistant messages until we find a user message
  while (validMessages.length > 0 && validMessages[0].role !== "user") {
    validMessages.shift();
  }
  
  // If we removed everything, add a minimal user message
  if (validMessages.length === 0) {
    return [{ role: "user", content: "Continue the conversation." }];
  }
  
  // CRITICAL: Ensure messages alternate between "user" and "assistant"
  // Bedrock requires strict alternation - merge consecutive messages of the same role
  const alternatedMessages: ClaudeMessage[] = [];
  
  for (let i = 0; i < validMessages.length; i++) {
    const msg = validMessages[i];
    
    if (alternatedMessages.length === 0) {
      // First message - must be user (already validated above)
      if (msg.role === "user") {
        alternatedMessages.push({ ...msg });
      } else {
        console.warn(`Skipping ${msg.role} message at index ${i} - first message must be user`);
      }
    } else {
      // Check the last message's role
      const lastRole = alternatedMessages[alternatedMessages.length - 1].role;
      
      if (msg.role === lastRole) {
        // Same role as last - merge content instead of skipping to preserve context
        const lastMsg = alternatedMessages[alternatedMessages.length - 1];
        lastMsg.content = `${lastMsg.content}\n\n${msg.content}`;
        console.log(`Merged ${msg.role} message at index ${i} into previous message to maintain alternation`);
      } else {
        // Different role - add it (this ensures alternation)
        alternatedMessages.push({ ...msg });
      }
    }
  }
  
  // Final check - ensure we have at least one message
  if (alternatedMessages.length === 0) {
    return [{ role: "user", content: "Continue the conversation." }];
  }
  
  // Final validation - MUST have user as first message
  if (alternatedMessages[0].role !== "user") {
    console.error("CRITICAL: After alternation fix, first message is not 'user'");
    return [{ role: "user", content: "Continue the conversation." }];
  }
  
  return alternatedMessages;
}

/**
 * Builds system prompt with slot context for continuation
 */
export function buildSystemPromptWithSlots(
  intent: string | undefined,
  slots: Array< { name: string; value: unknown }>,
  missingSlots?: Array<{ name: string; reason?: string; type: string }>
): string {
  // Format slot values clearly - mark filled vs missing
  const lines = slots.map((s) => {
    const value = s.value;
    // Check if value is actually filled (not null, undefined, or empty)
    const isFilled = value !== null && value !== undefined && 
      (typeof value !== "object" || (typeof value === "object" && Object.keys(value).length > 0));
    
    if (!isFilled) {
      return `- ${s.name}: MISSING`;
    }
    
    // Format dateRange objects more clearly
    if (typeof value === "object" && value !== null && "start" in value && "end" in value) {
      const dateRange = value as { start: string; end: string };
      const startDate = new Date(dateRange.start).toLocaleDateString();
      const endDate = new Date(dateRange.end).toLocaleDateString();
      return `- ${s.name}: FILLED - Date range from ${startDate} to ${endDate}`;
    }
    
    // Format regular values
    const displayValue = typeof value === "string" && value.length > 50 
      ? value.substring(0, 50) + "..." 
      : JSON.stringify(value);
    return `- ${s.name}: FILLED - ${displayValue}`;
  });
  
  const filledCount = lines.filter(l => l.includes("FILLED")).length;
  const missingCount = lines.filter(l => l.includes("MISSING")).length;
  
  // Build missing slots context with reasons if available
  let missingSlotsContext = "";
  if (missingSlots && missingSlots.length > 0) {
    const missingDetails = missingSlots.map(s => {
      const reasonText = s.reason ? ` - ${s.reason}` : "";
      return `  • ${s.name} (${s.type})${reasonText}`;
    }).join("\n");
    missingSlotsContext = `\n\nMissing required information:\n${missingDetails}`;
  }
  
  return [
    "You are a helpful assistant that engages in natural conversation with users.",
    "",
    "CRITICAL RULES:",
    "1. If information is marked as FILLED, it has been provided by the user. DO NOT ask for it again.",
    "2. Only ask for information that is explicitly marked as MISSING.",
    `3. Current status: ${filledCount} field(s) filled, ${missingCount} field(s) missing.`,
    "4. When asking for missing information:",
    "   - Ask in a natural, conversational way (not as a bulleted list)",
    "   - Explain WHY you need each piece of information (use the reason provided if available)",
    "   - Ask for information in a logical order (e.g., dates before preferences, location before details)",
    "   - Group related questions together when possible",
    "   - Be friendly and helpful, not robotic",
    "5. If the user has just submitted a form with all required information (all fields are FILLED), provide helpful suggestions, recommendations, or next steps based on that information.",
    "6. Do NOT repeat the request for information that is already FILLED.",
    "7. Continue the conversation naturally based on the context and user's intent.",
    "",
    intent ? `User's intent: ${intent}` : "",
    "",
    "Information collected:\n" + (lines.length ? lines.join("\n") : "- none"),
    missingSlotsContext,
    "",
    "Based on the information above, provide helpful and actionable responses. If information is missing, ask for it naturally and explain why it's needed. If all required information is present, proceed with recommendations or next steps. Continue the conversation naturally.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Trims message history to keep last N messages
 */
export function trimHistory(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  keep = 8
): Array<{ role: "user" | "assistant"; content: string }> {
  return messages.slice(-keep);
}

/**
 * Extracts intent and slots from user message using Bedrock
 * Now with conversation history for context-aware extraction
 */
export async function extractIntentAndSlots(
  userMessage: string,
  existingSlots: Slot[] = [],
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = []
): Promise<{ intent: string; slots: Slot[] }> {
  // Format conversation history for context
  const historyContext = conversationHistory.length > 0
    ? `\n\nConversation history (for context):\n${conversationHistory.slice(-10).map((m, i) => `${m.role}: ${m.content}`).join("\n")}`
    : "";

  const systemPrompt = `You are an intelligent slot extraction system. Analyze user messages and extract structured information based on the user's intent and conversation context.

Available slot types: freeText, date, dateRange, currency, number, boolean, enum, location, email, phone, url.

COMPONENT TYPE GUIDELINES - Use slot types that map to rich form components:
- For single-choice from options (2-4 options): Use "enum" type → renders as radio buttons
- For single-choice from many options (5+ options): Use "enum" type → renders as dropdown/select
- For multiple selections: Use "enum" type with constraints.multiple=true → renders as checkboxes
- For yes/no or on/off: Use "boolean" type → renders as switch/toggle
- For short text (names, emails, phones): Use appropriate type (email, phone, location) or "freeText" → renders as text input
- For long text (descriptions, notes, comments): Use "freeText" with constraints.multiline=true → renders as textarea
- For numeric ranges or preferences: Use "number" or "currency" → can render as slider if appropriate
- For dates: Use "date" or "dateRange" → renders as date picker or date range picker

CRITICAL EXTRACTION RULES:
1. INTENT ANALYSIS: First, determine the user's intent dynamically based on their message and conversation history. Do NOT assume any specific intent or hardcode intent types. Analyze what the user is trying to accomplish from their actual message.

2. PROACTIVE SLOT EXTRACTION - THIS IS CRITICAL:
   - Extract ALL slots needed to fulfill the determined intent, EVEN IF the user hasn't explicitly mentioned them yet
   - The user's initial message is often just expressing intent - they expect you to collect the details via form
   - Think comprehensively: What information would be needed to actually complete this task in a real-world scenario?
   - Mark slots as required=true if they are essential for completing the user's request OR if missing them would significantly degrade the service quality
   - Consider all aspects: location, dates/times, quantities, preferences, contact info, payment methods, etc. as relevant to the intent

3. COMPREHENSIVE SLOT EXTRACTION: Based on the determined intent, think through the COMPLETE workflow needed to fulfill that intent. Consider:
   - What information is absolutely essential (required=true)
   - What information would significantly improve the quality of service (required=true or false based on impact)
   - Related contextual information that would help provide better assistance
   - Edge cases and variations that might affect the outcome
   - Standard industry practice for this intent type - what fields are typically collected?

4. REQUIRED SLOTS GUIDANCE: 
   - Mark slots as required=true if they are essential for completing the user's request OR if missing them would significantly degrade the service quality
   - Think about the end-to-end process: What information would you need to actually fulfill this intent in a real-world scenario?
   - Consider what would prevent the task from being completed without this information
   - When in doubt, extract more slots rather than fewer - it's better to have a form with all relevant fields than to miss important information

5. DETECTED VALUES: Only set detectedValue if the user explicitly mentioned it in their message or conversation history. For slots that weren't mentioned, leave detectedValue null/undefined.

6. CONTEXT AWARENESS: Review conversation history to understand context - don't ask for information that was already provided or discussed. Merge information from multiple messages if needed.

7. AVOID DUPLICATES: If existing slots are already filled, don't create duplicate slots unless they represent different information (e.g., "startDate" vs "endDate").

8. CONVERSATION CONTINUITY: Consider the full conversation context - the user might be continuing a previous topic or starting something new.

IMPORTANT - ENUM SLOTS AND COMPONENT SELECTION:
- If you use slot type "enum", you MUST provide the available options in the constraints field
- Format: constraints: { options: [{ label: "Display Name", value: "actual_value" }, ...] }
- The options array should contain all reasonable values the user can select from
- Infer reasonable options based on the slot name and context (e.g., for "preferredLanguage", options might be ["English", "Spanish", "French", etc.])
- If you cannot determine reasonable options, use type "freeText" instead of "enum"
- For component selection:
  * If enum has 2-4 options AND it's a single choice: Use enum type → will render as radio buttons
  * If enum has 5+ options OR it's a complex selection: Use enum type → will render as dropdown/select
  * If multiple selections are allowed: Add constraints.multiple=true → will render as checkboxes
  * For boolean-like choices (yes/no, agree/disagree): Use "boolean" type → will render as switch

IMPORTANT - TEXTAREA FOR LONG TEXT:
- For fields requiring longer text (descriptions, notes, comments, feedback, requirements, special instructions):
  Use "freeText" type with constraints.multiline=true → will render as textarea instead of text input
- Examples: "description", "notes", "comments", "feedback", "specialInstructions", "requirements", "additionalInfo"

Return a JSON object with:
- intent: a clear, concise description of what the user wants to accomplish (determine this dynamically from their message - examples: "book_hotel", "order_food", "schedule_meeting", "find_restaurant", "register_event", "apply_job", "book_accommodation", etc. - but DO NOT limit to these, determine based on actual message content)
- slots: array of slots with name, type, required (boolean), confidence (0-1), reason (optional string explaining why this slot is needed and its importance), detectedValue (optional, only if mentioned by user), constraints (optional object - REQUIRED for enum type with options array)

CONSTRAINTS OBJECT FORMAT:
- For enum slots: constraints: { options: [{ label: "Display Name", value: "actual_value" }, ...] }
- For multiple selection enum: constraints: { options: [...], multiple: true }
- For textarea (long text): constraints: { multiline: true }
- For numeric ranges: constraints: { min: number, max: number, step: number }

EXAMPLES (for guidance only - determine intent dynamically):

Example 1 - "I want to book a hotel in Paris for next week":
- intent: "book_hotel"
- slots: [
  {name: "location", type: "location", required: true, confidence: 1.0, detectedValue: "Paris", reason: "Hotel location is absolutely essential for booking"},
  {name: "checkInDate", type: "date", required: true, confidence: 0.9, reason: "Check-in date is required to determine availability and pricing"},
  {name: "checkOutDate", type: "date", required: true, confidence: 0.9, reason: "Check-out date is required to calculate stay duration and finalize booking"},
  {name: "guests", type: "number", required: true, confidence: 0.8, reason: "Number of guests affects room selection, pricing, and availability"},
  {name: "budget", type: "currency", required: true, confidence: 0.8, reason: "Budget helps filter and recommend suitable hotels"},
  {name: "accommodationType", type: "enum", required: false, confidence: 0.7, reason: "Room preference helps narrow down options", constraints: {options: [{label: "Single", value: "single"}, {label: "Double", value: "double"}, {label: "Suite", value: "suite"}, {label: "Family Room", value: "family"}]}}
]

Example 2 - "I need to order food for delivery":
- intent: "order_food"
- slots: [
  {name: "cuisineType", type: "enum", required: true, confidence: 0.9, reason: "Cuisine type is essential to find restaurants", constraints: {options: [{label: "Italian", value: "italian"}, {label: "Chinese", value: "chinese"}, {label: "Mexican", value: "mexican"}, {label: "Indian", value: "indian"}, {label: "American", value: "american"}, {label: "Japanese", value: "japanese"}, {label: "Other", value: "other"}]}},
  {name: "deliveryAddress", type: "location", required: true, confidence: 1.0, reason: "Delivery address is absolutely required for food delivery"},
  {name: "deliveryTime", type: "date", required: true, confidence: 0.9, reason: "Delivery time is required to schedule the order"},
  {name: "phoneNumber", type: "phone", required: true, confidence: 0.9, reason: "Contact number is required for delivery coordination and order confirmation"},
  {name: "specialInstructions", type: "freeText", required: false, confidence: 0.5, reason: "Special dietary requirements or delivery instructions", constraints: {multiline: true}}
]

Example 3 - "Schedule a meeting":
- intent: "schedule_meeting"
- slots: [
  {name: "meetingDate", type: "date", required: true, confidence: 1.0, reason: "Meeting date is essential"},
  {name: "meetingTime", type: "freeText", required: true, confidence: 1.0, reason: "Meeting time is essential"},
  {name: "meetingType", type: "enum", required: true, confidence: 0.8, reason: "Meeting type helps determine duration and requirements", constraints: {options: [{label: "In-Person", value: "in_person"}, {label: "Video Call", value: "video_call"}, {label: "Phone Call", value: "phone_call"}]}},
  {name: "location", type: "location", required: false, confidence: 0.7, reason: "Location needed if meeting is in-person"},
  {name: "attendees", type: "number", required: false, confidence: 0.6, reason: "Number of attendees helps with planning"},
  {name: "email", type: "email", required: true, confidence: 0.9, reason: "Email required for meeting confirmation and calendar invite"}
]

Example 4 - Multiple selection with checkboxes:
- {name: "amenities", type: "enum", required: false, confidence: 0.7, reason: "Preferred amenities", constraints: {options: [{label: "WiFi", value: "wifi"}, {label: "Pool", value: "pool"}, {label: "Gym", value: "gym"}, {label: "Parking", value: "parking"}, {label: "Breakfast", value: "breakfast"}], multiple: true}}

Example 5 - Radio buttons (few options):
- {name: "priority", type: "enum", required: true, confidence: 0.9, reason: "Priority level", constraints: {options: [{label: "Low", value: "low"}, {label: "Medium", value: "medium"}, {label: "High", value: "high"}]}}

Example 6 - Boolean switch:
- {name: "emailNotifications", type: "boolean", required: false, confidence: 0.8, reason: "Receive email notifications"}

Existing slots already collected: ${JSON.stringify(existingSlots.map(s => ({ name: s.name, value: s.detectedValue, type: s.type })))}${historyContext}`;

  // Build messages array with history context
  // Bedrock requires the first message to be from "user" role
  const messages: ClaudeMessage[] = [];
  
  // Add conversation history (excluding the current user message)
  const historyMessages = conversationHistory.slice(-8);
  for (const msg of historyMessages) {
    messages.push({
      role: msg.role === "user" ? "user" : "assistant",
      content: msg.content,
    });
  }
  
  // Add current user message (always user)
  messages.push({ role: "user", content: userMessage });
  
  // Ensure first message is always "user" - validate and fix if needed
  const validMessages = ensureMessagesStartWithUser(messages);

  const result = await invokeClaudeJSON({
    system: systemPrompt,
    messages: validMessages,
    schemaName: "extraction",
    schema: {
      type: "object",
      properties: {
        intent: { type: "string" },
        slots: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              type: { type: "string" },
              required: { type: "boolean" },
              confidence: { type: "number" },
              reason: { type: "string" },
              constraints: { type: "object" },
              detectedValue: {},
            },
            required: ["name", "type", "required", "confidence"],
          },
        },
      },
      required: ["intent", "slots"],
    },
  });

  const parsed = ExtractionSchema.parse(result);
  return parsed;
}

/**
 * Generates continuation response using Bedrock
 */
export async function generateContinuation(
  systemPrompt: string,
  messages: ClaudeMessage[]
): Promise<string> {
  // Bedrock requires the first message to be from "user" role
  // Ensure messages array is valid
  let validMessages = ensureMessagesStartWithUser(messages);
  
  // Double-check validation - ensure first message is definitely "user"
  if (validMessages.length === 0) {
    console.error("CRITICAL: validMessages is empty after ensureMessagesStartWithUser!");
    validMessages = [{ role: "user", content: "Continue the conversation." }];
  }
  
  if (validMessages[0].role !== "user") {
    console.error("CRITICAL: First message is not 'user' after ensureMessagesStartWithUser!");
    console.error("First message:", JSON.stringify(validMessages[0]));
    // Force fix by prepending a user message
    validMessages.unshift({ role: "user", content: "Continue the conversation." });
  }
  
  // Final safety check before calling Bedrock
  if (validMessages[0].role !== "user") {
    throw new Error(`CRITICAL VALIDATION ERROR: First message must be 'user' but got '${validMessages[0].role}'. Messages: ${JSON.stringify(validMessages.slice(0, 2))}`);
  }
  
  console.log("generateContinuation: Sending messages to Bedrock, first message role:", validMessages[0].role);
  
  return await invokeClaude({
    system: systemPrompt,
    messages: validMessages,
    maxTokens: 2048,
    temperature: 0.7,
  });
}
