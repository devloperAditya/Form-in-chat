/**
 * Accessible boolean/switch input component - renders as toggle switch
 */
import { forwardRef } from "react";
import { UseFormRegisterReturn } from "react-hook-form";

export interface BooleanInputProps {
  label: string;
  name: string;
  register: UseFormRegisterReturn;
  error?: string;
  required?: boolean;
  helpText?: string;
  id?: string;
}

export const BooleanInput = forwardRef<HTMLInputElement, BooleanInputProps>(
  (
    { label, name, register, error, required, helpText, id },
    ref
  ) => {
    const inputId = id || `boolean_${name}`;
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
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <label
              htmlFor={inputId}
              className="block text-sm font-bold text-purple-900 tracking-tight"
            >
              {label}
              {required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
            </label>
            {helpText && (
              <p id={helpId} className="mt-2 text-sm text-purple-800 leading-relaxed">
                {helpText}
              </p>
            )}
          </div>
          <div className="ml-6 flex-shrink-0">
            <label
              htmlFor={inputId}
              className="relative inline-flex items-center cursor-pointer group"
            >
              <input
                {...registerProps}
                ref={mergedRef}
                id={inputId}
                type="checkbox"
                required={required}
                aria-describedby={describedBy}
                aria-invalid={error ? "true" : "false"}
                aria-required={required}
                className="sr-only peer"
              />
              <div className="w-16 h-8 bg-purple-200/60 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300/50 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-2 after:border-purple-300 after:rounded-full after:h-7 after:w-7 after:transition-all after:duration-300 peer-checked:bg-gradient-to-r peer-checked:from-purple-600 peer-checked:via-pink-600 peer-checked:to-orange-500 shadow-unique peer-checked:shadow-unique-lg group-hover:scale-105 transition-transform"></div>
            </label>
          </div>
        </div>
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

BooleanInput.displayName = "BooleanInput";
