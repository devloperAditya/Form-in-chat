/**
 * AWS Bedrock client wrapper for Claude models
 */
import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { config } from "./env";

// Lazy initialization - only create client when needed (at runtime, not deployment time)
let bedrockClient: BedrockRuntimeClient | null = null;

function getBedrockClient(): BedrockRuntimeClient {
  if (!bedrockClient) {
    bedrockClient = new BedrockRuntimeClient({
      region: config.awsRegion,
      credentials: {
        accessKeyId: config.awsAccessKeyId,
        secretAccessKey: config.awsSecretAccessKey,
      },
    });
  }
  return bedrockClient;
}

export interface ClaudeMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Validates and fixes messages array to ensure Bedrock requirements are met
 * CRITICAL: This is the final gatekeeper before sending to AWS
 * Bedrock requirements:
 * 1. First message must be "user"
 * 2. Messages must alternate between "user" and "assistant"
 * Throws error if messages cannot be fixed (to catch bugs)
 */
function validateAndFixMessages(messages: ClaudeMessage[]): ClaudeMessage[] {
  // Check if messages array exists and is an array
  if (!Array.isArray(messages)) {
    throw new Error(`Invalid messages: expected array, got ${typeof messages}`);
  }

  // If empty, return a minimal user message
  if (messages.length === 0) {
    console.warn("WARNING: Empty messages array, using fallback user message");
    return [{ role: "user", content: "Continue the conversation." }];
  }

  // Validate each message structure
  const validMessages: ClaudeMessage[] = [];
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (!msg || typeof msg !== "object") {
      console.warn(`Skipping invalid message at index ${i}: not an object`);
      continue;
    }
    if (msg.role !== "user" && msg.role !== "assistant") {
      console.warn(`Skipping invalid message at index ${i}: invalid role '${msg.role}'`);
      continue;
    }
    if (typeof msg.content !== "string" || msg.content.trim() === "") {
      console.warn(`Skipping invalid message at index ${i}: empty or non-string content`);
      continue;
    }
    validMessages.push({
      role: msg.role,
      content: msg.content.trim(),
    });
  }

  // If no valid messages, use fallback
  if (validMessages.length === 0) {
    console.warn("WARNING: No valid messages after filtering, using fallback");
    return [{ role: "user", content: "Continue the conversation." }];
  }

  // CRITICAL: Bedrock requires first message to be "user"
  // Remove leading assistant messages
  while (validMessages.length > 0 && validMessages[0].role !== "user") {
    const removed = validMessages.shift();
    console.warn(`Removed leading ${removed?.role} message to satisfy Bedrock requirement`);
  }

  // If we removed everything, add a user message
  if (validMessages.length === 0) {
    console.warn("WARNING: All messages were assistant messages, using fallback user message");
    return [{ role: "user", content: "Continue the conversation." }];
  }

  // CRITICAL: Bedrock requires messages to alternate between "user" and "assistant"
  // Merge consecutive messages of the same role to preserve context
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
      } else {
        // Different role - add it (this ensures alternation)
        alternatedMessages.push({ ...msg });
      }
    }
  }

  // Final validation - MUST have user as first message
  if (alternatedMessages.length === 0) {
    console.warn("WARNING: No messages after alternation fix, using fallback");
    return [{ role: "user", content: "Continue the conversation." }];
  }

  if (alternatedMessages[0].role !== "user") {
    // This should never happen, but if it does, it's a bug
    throw new Error(
      `CRITICAL BUG: After validation, first message is '${alternatedMessages[0].role}' not 'user'. ` +
      `Messages: ${JSON.stringify(alternatedMessages.slice(0, 3).map(m => ({ role: m.role, content: m.content.substring(0, 30) })))}`
    );
  }

  // Final check: ensure alternation is correct
  for (let i = 1; i < alternatedMessages.length; i++) {
    if (alternatedMessages[i].role === alternatedMessages[i - 1].role) {
      throw new Error(
        `CRITICAL BUG: Found consecutive ${alternatedMessages[i].role} messages at indices ${i - 1} and ${i}. ` +
        `Messages must alternate between user and assistant.`
      );
    }
  }

  return alternatedMessages;
}

export interface InvokeClaudeJSONInput {
  system: string;
  messages: ClaudeMessage[];
  schemaName: string;
  schema: Record<string, unknown>;
  modelId?: string;
}

/**
 * Invokes Claude model via Bedrock with tool-style JSON schema extraction
 */
export async function invokeClaudeJSON(
  input: InvokeClaudeJSONInput
): Promise<unknown> {
  const modelId = input.modelId || config.bedrockModelId;

  // CRITICAL: Validate and fix messages BEFORE sending to AWS
  const validatedMessages = validateAndFixMessages(input.messages);
  
  // Log validation for debugging
  if (validatedMessages !== input.messages) {
    console.log("invokeClaudeJSON: Messages were validated/fixed before sending");
  }
  console.log(`invokeClaudeJSON: Sending ${validatedMessages.length} messages, first role: ${validatedMessages[0].role}`);

  // ABSOLUTE FINAL CHECK - right before creating body
  if (!Array.isArray(validatedMessages) || validatedMessages.length === 0 || validatedMessages[0].role !== "user") {
    const errorMsg = `CRITICAL: Invalid messages before body creation. Length: ${validatedMessages?.length}, First role: ${validatedMessages?.[0]?.role}`;
    console.error(errorMsg);
    console.error("Validated messages:", JSON.stringify(validatedMessages?.slice(0, 3)));
    throw new Error(errorMsg);
  }

  const body = {
    anthropic_version: "bedrock-2023-05-31",
    system: input.system,
    messages: validatedMessages.map((m) => {
      // Final validation inside map - ensure role is valid
      if (m.role !== "user" && m.role !== "assistant") {
        throw new Error(`Invalid message role in map: ${m.role}`);
      }
      return {
        role: m.role,
        content: [{ type: "text", text: m.content }],
      };
    }),
    tools: [
      {
        name: input.schemaName,
        description: "Return ONLY valid JSON for the given schema.",
        input_schema: input.schema,
      },
    ],
    tool_choice: { type: "tool", name: input.schemaName },
    max_tokens: 1024,
    temperature: 0,
  };
  
  // FINAL FINAL CHECK - validate the body messages array
  if (!body.messages || body.messages.length === 0 || body.messages[0].role !== "user") {
    const errorMsg = `CRITICAL: Invalid body.messages. Length: ${body.messages?.length}, First role: ${body.messages?.[0]?.role}`;
    console.error(errorMsg);
    console.error("Body messages:", JSON.stringify(body.messages?.slice(0, 3)));
    throw new Error(errorMsg);
  }

  try {
    // ABSOLUTE FINAL CHECK - right before JSON.stringify
    if (!body.messages || body.messages.length === 0 || body.messages[0].role !== "user") {
      const errorMsg = `CRITICAL: Invalid messages in body before JSON.stringify. Length: ${body.messages?.length}, First role: ${body.messages?.[0]?.role}`;
      console.error(errorMsg);
      console.error("Full body messages:", JSON.stringify(body.messages));
      throw new Error(errorMsg);
    }
    
    const bodyString = JSON.stringify(body);
    
    // Sanity check the JSON string contains "user" as first role
    const bodyParsed = JSON.parse(bodyString);
    if (!bodyParsed.messages || bodyParsed.messages.length === 0 || bodyParsed.messages[0].role !== "user") {
      const errorMsg = `CRITICAL: Invalid messages after JSON round-trip. Length: ${bodyParsed.messages?.length}, First role: ${bodyParsed.messages?.[0]?.role}`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }
    
    const response = await getBedrockClient().send(
      new InvokeModelCommand({
        modelId,
        contentType: "application/json",
        accept: "application/json",
        body: bodyString,
      })
    );

    const responseBody = JSON.parse(
      Buffer.from(response.body as Uint8Array).toString()
    );

    // Extract tool use content
    if (
      responseBody.content &&
      Array.isArray(responseBody.content) &&
      responseBody.content.length > 0
    ) {
      const toolUse = responseBody.content[0];
      if (toolUse.type === "tool_use" && toolUse.input) {
        return toolUse.input;
      }
    }

    throw new Error("Invalid response format from Bedrock");
  } catch (error) {
    console.error("Bedrock invocation error:", error);
    throw error;
  }
}

/**
 * Invokes Claude model for continuation (non-JSON)
 */
export async function invokeClaude(
  input: {
    system: string;
    messages: ClaudeMessage[];
    modelId?: string;
    maxTokens?: number;
    temperature?: number;
  }
): Promise<string> {
  const modelId = input.modelId || config.bedrockModelId;
  const maxTokens = input.maxTokens || 2048;
  const temperature = input.temperature ?? 0.7;

  // CRITICAL: Validate and fix messages BEFORE sending to AWS
  const validatedMessages = validateAndFixMessages(input.messages);
  
  // Log validation for debugging
  if (validatedMessages !== input.messages) {
    console.log("invokeClaude: Messages were validated/fixed before sending");
  }
  console.log(`invokeClaude: Sending ${validatedMessages.length} messages, first role: ${validatedMessages[0].role}`);

  // ABSOLUTE FINAL CHECK - right before creating body
  if (!Array.isArray(validatedMessages) || validatedMessages.length === 0 || validatedMessages[0].role !== "user") {
    const errorMsg = `CRITICAL: Invalid messages before body creation. Length: ${validatedMessages?.length}, First role: ${validatedMessages?.[0]?.role}`;
    console.error(errorMsg);
    console.error("Validated messages:", JSON.stringify(validatedMessages?.slice(0, 3)));
    throw new Error(errorMsg);
  }

  const body = {
    anthropic_version: "bedrock-2023-05-31",
    system: input.system,
    messages: validatedMessages.map((m) => {
      // Final validation inside map - ensure role is valid
      if (m.role !== "user" && m.role !== "assistant") {
        throw new Error(`Invalid message role in map: ${m.role}`);
      }
      return {
        role: m.role,
        content: [{ type: "text", text: m.content }],
      };
    }),
    max_tokens: maxTokens,
    temperature,
  };
  
  // FINAL FINAL CHECK - validate the body messages array
  if (!body.messages || body.messages.length === 0 || body.messages[0].role !== "user") {
    const errorMsg = `CRITICAL: Invalid body.messages. Length: ${body.messages?.length}, First role: ${body.messages?.[0]?.role}`;
    console.error(errorMsg);
    console.error("Body messages:", JSON.stringify(body.messages?.slice(0, 3)));
    throw new Error(errorMsg);
  }

  try {
    // ABSOLUTE FINAL CHECK - right before JSON.stringify
    if (!body.messages || body.messages.length === 0 || body.messages[0].role !== "user") {
      const errorMsg = `CRITICAL: Invalid messages in body before JSON.stringify. Length: ${body.messages?.length}, First role: ${body.messages?.[0]?.role}`;
      console.error(errorMsg);
      console.error("Full body messages:", JSON.stringify(body.messages));
      throw new Error(errorMsg);
    }
    
    const bodyString = JSON.stringify(body);
    
    // Sanity check the JSON string contains "user" as first role
    const bodyParsed = JSON.parse(bodyString);
    if (!bodyParsed.messages || bodyParsed.messages.length === 0 || bodyParsed.messages[0].role !== "user") {
      const errorMsg = `CRITICAL: Invalid messages after JSON round-trip. Length: ${bodyParsed.messages?.length}, First role: ${bodyParsed.messages?.[0]?.role}`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }
    
    const response = await getBedrockClient().send(
      new InvokeModelCommand({
        modelId,
        contentType: "application/json",
        accept: "application/json",
        body: bodyString,
      })
    );

    const responseBody = JSON.parse(
      Buffer.from(response.body as Uint8Array).toString()
    );

    if (
      responseBody.content &&
      Array.isArray(responseBody.content) &&
      responseBody.content.length > 0
    ) {
      return responseBody.content[0].text || "";
    }

    throw new Error("Invalid response format from Bedrock");
  } catch (error) {
    console.error("Bedrock invocation error:", error);
    throw error;
  }
}

