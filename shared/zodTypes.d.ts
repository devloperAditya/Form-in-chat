import { z } from "zod";
export type SlotType = "freeText" | "date" | "dateRange" | "currency" | "number" | "boolean" | "enum" | "location" | "email" | "phone" | "url";
export declare const SlotSchema: z.ZodObject<{
    name: z.ZodString;
    type: z.ZodType<SlotType, z.ZodTypeDef, SlotType>;
    required: z.ZodBoolean;
    confidence: z.ZodNumber;
    reason: z.ZodOptional<z.ZodString>;
    constraints: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    detectedValue: z.ZodOptional<z.ZodUnknown>;
}, "strip", z.ZodTypeAny, {
    name: string;
    type: SlotType;
    required: boolean;
    confidence: number;
    reason?: string | undefined;
    constraints?: Record<string, unknown> | undefined;
    detectedValue?: unknown;
}, {
    name: string;
    type: SlotType;
    required: boolean;
    confidence: number;
    reason?: string | undefined;
    constraints?: Record<string, unknown> | undefined;
    detectedValue?: unknown;
}>;
export type Slot = z.infer<typeof SlotSchema>;
export type ComponentType = "text" | "textarea" | "date" | "dateRange" | "number" | "currency" | "slider" | "boolean" | "select";
export declare const FormFieldSchema: z.ZodObject<{
    name: z.ZodString;
    label: z.ZodString;
    component: z.ZodType<ComponentType, z.ZodTypeDef, ComponentType>;
    required: z.ZodOptional<z.ZodBoolean>;
    placeholder: z.ZodOptional<z.ZodString>;
    helpText: z.ZodOptional<z.ZodString>;
    options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        value: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        label: string;
        value: string;
    }, {
        label: string;
        value: string;
    }>, "many">>;
    min: z.ZodOptional<z.ZodNumber>;
    max: z.ZodOptional<z.ZodNumber>;
    step: z.ZodOptional<z.ZodNumber>;
    pattern: z.ZodOptional<z.ZodString>;
    constraints: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    label: string;
    component: ComponentType;
    step?: number | undefined;
    required?: boolean | undefined;
    options?: {
        label: string;
        value: string;
    }[] | undefined;
    constraints?: Record<string, unknown> | undefined;
    placeholder?: string | undefined;
    helpText?: string | undefined;
    min?: number | undefined;
    max?: number | undefined;
    pattern?: string | undefined;
}, {
    name: string;
    label: string;
    component: ComponentType;
    step?: number | undefined;
    required?: boolean | undefined;
    options?: {
        label: string;
        value: string;
    }[] | undefined;
    constraints?: Record<string, unknown> | undefined;
    placeholder?: string | undefined;
    helpText?: string | undefined;
    min?: number | undefined;
    max?: number | undefined;
    pattern?: string | undefined;
}>;
export declare const FormSpecSchema: z.ZodObject<{
    formId: z.ZodString;
    fields: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        label: z.ZodString;
        component: z.ZodType<ComponentType, z.ZodTypeDef, ComponentType>;
        required: z.ZodOptional<z.ZodBoolean>;
        placeholder: z.ZodOptional<z.ZodString>;
        helpText: z.ZodOptional<z.ZodString>;
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            value: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            label: string;
            value: string;
        }, {
            label: string;
            value: string;
        }>, "many">>;
        min: z.ZodOptional<z.ZodNumber>;
        max: z.ZodOptional<z.ZodNumber>;
        step: z.ZodOptional<z.ZodNumber>;
        pattern: z.ZodOptional<z.ZodString>;
        constraints: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        label: string;
        component: ComponentType;
        step?: number | undefined;
        required?: boolean | undefined;
        options?: {
            label: string;
            value: string;
        }[] | undefined;
        constraints?: Record<string, unknown> | undefined;
        placeholder?: string | undefined;
        helpText?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
        pattern?: string | undefined;
    }, {
        name: string;
        label: string;
        component: ComponentType;
        step?: number | undefined;
        required?: boolean | undefined;
        options?: {
            label: string;
            value: string;
        }[] | undefined;
        constraints?: Record<string, unknown> | undefined;
        placeholder?: string | undefined;
        helpText?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
        pattern?: string | undefined;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    formId: string;
    fields: {
        name: string;
        label: string;
        component: ComponentType;
        step?: number | undefined;
        required?: boolean | undefined;
        options?: {
            label: string;
            value: string;
        }[] | undefined;
        constraints?: Record<string, unknown> | undefined;
        placeholder?: string | undefined;
        helpText?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
        pattern?: string | undefined;
    }[];
}, {
    formId: string;
    fields: {
        name: string;
        label: string;
        component: ComponentType;
        step?: number | undefined;
        required?: boolean | undefined;
        options?: {
            label: string;
            value: string;
        }[] | undefined;
        constraints?: Record<string, unknown> | undefined;
        placeholder?: string | undefined;
        helpText?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
        pattern?: string | undefined;
    }[];
}>;
export type FormField = z.infer<typeof FormFieldSchema>;
export type FormSpec = z.infer<typeof FormSpecSchema>;
export declare const ExtractionSchema: z.ZodObject<{
    intent: z.ZodString;
    slots: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        type: z.ZodType<SlotType, z.ZodTypeDef, SlotType>;
        required: z.ZodBoolean;
        confidence: z.ZodNumber;
        reason: z.ZodOptional<z.ZodString>;
        constraints: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        detectedValue: z.ZodOptional<z.ZodUnknown>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        type: SlotType;
        required: boolean;
        confidence: number;
        reason?: string | undefined;
        constraints?: Record<string, unknown> | undefined;
        detectedValue?: unknown;
    }, {
        name: string;
        type: SlotType;
        required: boolean;
        confidence: number;
        reason?: string | undefined;
        constraints?: Record<string, unknown> | undefined;
        detectedValue?: unknown;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    intent: string;
    slots: {
        name: string;
        type: SlotType;
        required: boolean;
        confidence: number;
        reason?: string | undefined;
        constraints?: Record<string, unknown> | undefined;
        detectedValue?: unknown;
    }[];
}, {
    intent: string;
    slots: {
        name: string;
        type: SlotType;
        required: boolean;
        confidence: number;
        reason?: string | undefined;
        constraints?: Record<string, unknown> | undefined;
        detectedValue?: unknown;
    }[];
}>;
export type Extraction = z.infer<typeof ExtractionSchema>;
export type MessageRole = "user" | "assistant" | "system";
export declare const MessageSchema: z.ZodObject<{
    role: z.ZodEnum<["user", "assistant", "system"]>;
    content: z.ZodString;
    ts: z.ZodOptional<z.ZodDate>;
}, "strip", z.ZodTypeAny, {
    role: "user" | "assistant" | "system";
    content: string;
    ts?: Date | undefined;
}, {
    role: "user" | "assistant" | "system";
    content: string;
    ts?: Date | undefined;
}>;
export type Message = z.infer<typeof MessageSchema>;
export declare const ChatResponseSchema: z.ZodObject<{
    messages: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<["user", "assistant", "system"]>;
        content: z.ZodString;
        ts: z.ZodOptional<z.ZodDate>;
    }, "strip", z.ZodTypeAny, {
        role: "user" | "assistant" | "system";
        content: string;
        ts?: Date | undefined;
    }, {
        role: "user" | "assistant" | "system";
        content: string;
        ts?: Date | undefined;
    }>, "many">;
    form: z.ZodOptional<z.ZodObject<{
        spec: z.ZodObject<{
            formId: z.ZodString;
            fields: z.ZodArray<z.ZodObject<{
                name: z.ZodString;
                label: z.ZodString;
                component: z.ZodType<ComponentType, z.ZodTypeDef, ComponentType>;
                required: z.ZodOptional<z.ZodBoolean>;
                placeholder: z.ZodOptional<z.ZodString>;
                helpText: z.ZodOptional<z.ZodString>;
                options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    label: z.ZodString;
                    value: z.ZodString;
                }, "strip", z.ZodTypeAny, {
                    label: string;
                    value: string;
                }, {
                    label: string;
                    value: string;
                }>, "many">>;
                min: z.ZodOptional<z.ZodNumber>;
                max: z.ZodOptional<z.ZodNumber>;
                step: z.ZodOptional<z.ZodNumber>;
                pattern: z.ZodOptional<z.ZodString>;
                constraints: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            }, "strip", z.ZodTypeAny, {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }, {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }>, "many">;
        }, "strip", z.ZodTypeAny, {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        }, {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        }>;
    }, "strip", z.ZodTypeAny, {
        spec: {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        };
    }, {
        spec: {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        };
    }>>;
    sessionId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    messages: {
        role: "user" | "assistant" | "system";
        content: string;
        ts?: Date | undefined;
    }[];
    form?: {
        spec: {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        };
    } | undefined;
    sessionId?: string | undefined;
}, {
    messages: {
        role: "user" | "assistant" | "system";
        content: string;
        ts?: Date | undefined;
    }[];
    form?: {
        spec: {
            formId: string;
            fields: {
                name: string;
                label: string;
                component: ComponentType;
                step?: number | undefined;
                required?: boolean | undefined;
                options?: {
                    label: string;
                    value: string;
                }[] | undefined;
                constraints?: Record<string, unknown> | undefined;
                placeholder?: string | undefined;
                helpText?: string | undefined;
                min?: number | undefined;
                max?: number | undefined;
                pattern?: string | undefined;
            }[];
        };
    } | undefined;
    sessionId?: string | undefined;
}>;
export type ChatResponse = z.infer<typeof ChatResponseSchema>;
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
//# sourceMappingURL=zodTypes.d.ts.map