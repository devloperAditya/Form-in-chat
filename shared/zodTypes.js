"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatResponseSchema = exports.MessageSchema = exports.ExtractionSchema = exports.FormSpecSchema = exports.FormFieldSchema = exports.SlotSchema = void 0;
const zod_1 = require("zod");
exports.SlotSchema = zod_1.z.object({
    name: zod_1.z.string(),
    type: zod_1.z.custom(),
    required: zod_1.z.boolean(),
    confidence: zod_1.z.number().min(0).max(1),
    reason: zod_1.z.string().optional(),
    constraints: zod_1.z.record(zod_1.z.unknown()).optional(),
    detectedValue: zod_1.z.unknown().optional(),
});
exports.FormFieldSchema = zod_1.z.object({
    name: zod_1.z.string(),
    label: zod_1.z.string(),
    component: zod_1.z.custom(),
    required: zod_1.z.boolean().optional(),
    placeholder: zod_1.z.string().optional(),
    helpText: zod_1.z.string().optional(),
    options: zod_1.z
        .array(zod_1.z.object({ label: zod_1.z.string(), value: zod_1.z.string() }))
        .optional(),
    min: zod_1.z.number().optional(),
    max: zod_1.z.number().optional(),
    step: zod_1.z.number().optional(),
    pattern: zod_1.z.string().optional(),
    constraints: zod_1.z.record(zod_1.z.unknown()).optional(),
});
exports.FormSpecSchema = zod_1.z.object({
    formId: zod_1.z.string(),
    fields: zod_1.z.array(exports.FormFieldSchema),
});
exports.ExtractionSchema = zod_1.z.object({
    intent: zod_1.z.string(),
    slots: zod_1.z.array(exports.SlotSchema),
});
exports.MessageSchema = zod_1.z.object({
    role: zod_1.z.enum(["user", "assistant", "system"]),
    content: zod_1.z.string(),
    ts: zod_1.z.date().optional(),
});
exports.ChatResponseSchema = zod_1.z.object({
    messages: zod_1.z.array(exports.MessageSchema),
    form: zod_1.z
        .object({
        spec: exports.FormSpecSchema,
    })
        .optional(),
    sessionId: zod_1.z.string().optional(),
});
//# sourceMappingURL=zodTypes.js.map