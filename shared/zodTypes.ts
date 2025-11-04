import { z } from "zod";

// Slot Types
export type SlotType =
  | "freeText"
  | "date"
  | "dateRange"
  | "currency"
  | "number"
  | "boolean"
  | "enum"
  | "location"
  | "email"
  | "phone"
  | "url";

export const SlotSchema = z.object({
  name: z.string(),
  type: z.custom<SlotType>(),
  required: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().optional(),
  constraints: z.record(z.unknown()).optional(),
  detectedValue: z.unknown().optional(),
});

export type Slot = z.infer<typeof SlotSchema>;

// FormSpec Types
export type ComponentType =
  | "text"
  | "textarea"
  | "date"
  | "dateRange"
  | "number"
  | "currency"
  | "slider"
  | "boolean"
  | "select";

export const FormFieldSchema = z.object({
  name: z.string(),
  label: z.string(),
  component: z.custom<ComponentType>(),
  required: z.boolean().optional(),
  placeholder: z.string().optional(),
  helpText: z.string().optional(),
  options: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  pattern: z.string().optional(),
  constraints: z.record(z.unknown()).optional(),
});

export const FormSpecSchema = z.object({
  formId: z.string(),
  fields: z.array(FormFieldSchema),
});

export type FormField = z.infer<typeof FormFieldSchema>;
export type FormSpec = z.infer<typeof FormSpecSchema>;

// LLM Extraction Output
export const ExtractionSchema = z.object({
  intent: z.string(),
  slots: z.array(SlotSchema),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

// Message Types
export type MessageRole = "user" | "assistant" | "system";

export const MessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  ts: z.date().optional(),
});

export type Message = z.infer<typeof MessageSchema>;

// Chat Response Types
export const ChatResponseSchema = z.object({
  messages: z.array(MessageSchema),
  form: z
    .object({
      spec: FormSpecSchema,
    })
    .optional(),
  sessionId: z.string().optional(),
});

export type ChatResponse = z.infer<typeof ChatResponseSchema>;

// Session Types
export interface SessionData {
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  ttlExpiresAt: Date;
  intent?: string;
  slotSummary?: Record<string, unknown>;
}

export interface SlotData {
  name: string;
  type: SlotType;
  value: unknown;
  confidence: number;
  ts: Date;
}
