/**
 * Accessible text input component
 */
import { forwardRef } from "react";
import { UseFormRegisterReturn } from "react-hook-form";

export interface TextInputProps {
  label: string;
  name: string;
  register: UseFormRegisterReturn;
  error?: string;
  placeholder?: string;
  helpText?: string;
  required?: boolean;
  type?: "text" | "email" | "tel" | "url";
  pattern?: string;
  id?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  (
    {
      label,
      name,
      register,
      error,
      placeholder,
      helpText,
      required,
      type = "text",
      pattern,
      id,
    },
    ref
  ) => {
    const inputId = id || `input_${name}`;
    const helpId = helpText ? `help_${name}` : undefined;
    const errorId = error ? `error_${name}` : undefined;
    const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

    // Merge refs - register.ref and forwardRef ref
    const { ref: registerRef, ...registerProps } = register;
    const mergedRef = (node: HTMLInputElement | null) => {
      if (registerRef) {
        if (typeof registerRef === "function") {
          registerRef(node);
        } else if (registerRef && typeof registerRef === "object" && "current" in registerRef) {
          (registerRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
        }
      }
      if (ref) {
        if (typeof ref === "function") {
          ref(node);
        } else {
          ref.current = node;
        }
      }
    };

    return (
      <div className="mb-6 w-full">
        <label
          htmlFor={inputId}
          className="block text-sm font-bold text-purple-900 mb-2.5 tracking-tight"
        >
          {label}
          {required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
        </label>
        <input
          {...registerProps}
          ref={mergedRef}
          id={inputId}
          type={type}
          placeholder={placeholder}
          pattern={pattern}
          required={required}
          aria-describedby={describedBy}
          aria-invalid={error ? "true" : "false"}
          aria-required={required}
          className={`w-full px-5 py-3.5 border-2 rounded-2xl focus-ring transition-all duration-300 text-base input-unique ${
            error 
              ? "border-pink-400 bg-pink-50/50 focus:border-pink-500 focus:ring-pink-200" 
              : "border-purple-200 bg-white/80 hover:border-purple-300 focus:border-purple-500 focus:ring-purple-100"
          }`}
        />
        {helpText && (
          <p id={helpId} className="mt-2.5 text-sm text-purple-800 leading-relaxed">
            {helpText}
          </p>
        )}
        {error && (
          <p
            id={errorId}
            role="alert"
            className="mt-2.5 text-sm text-pink-600 font-semibold flex items-center gap-1.5"
          >
            <span className="text-pink-500">⚠</span>
            {error}
          </p>
        )}
      </div>
    );
  }
);

TextInput.displayName = "TextInput";
