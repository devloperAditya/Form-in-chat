/**
 * Accessible select input component - supports dropdown, radio buttons, and checkboxes
 */
import { forwardRef } from "react";
import { UseFormRegisterReturn } from "react-hook-form";

export interface SelectInputProps {
  label: string;
  name: string;
  register: UseFormRegisterReturn;
  error?: string;
  options: Array<{ label: string; value: string }>;
  required?: boolean;
  helpText?: string;
  id?: string;
  multiple?: boolean; // For checkboxes
  renderAs?: "select" | "radio" | "checkbox"; // Force rendering mode
}

export const SelectInput = forwardRef<HTMLSelectElement | HTMLInputElement, SelectInputProps>(
  (
    { label, name, register, error, options, required, helpText, id, multiple, renderAs },
    ref
  ) => {
    const inputId = id || `select_${name}`;
    const helpId = helpText ? `help_${name}` : undefined;
    const errorId = error ? `error_${name}` : undefined;
    const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

    // Determine rendering mode
    const isMultiple = multiple || false;
    const mode = renderAs || (isMultiple ? "checkbox" : options.length <= 4 ? "radio" : "select");

    // Merge refs - register.ref and forwardRef ref
    const { ref: registerRef, ...registerProps } = register;
    const mergedRef = (node: HTMLSelectElement | HTMLInputElement | null) => {
      if (registerRef) {
        if (typeof registerRef === "function") {
          registerRef(node);
        } else if (registerRef && typeof registerRef === "object" && "current" in registerRef) {
          (registerRef as React.MutableRefObject<HTMLSelectElement | HTMLInputElement | null>).current = node;
        }
      }
      if (ref) {
        if (typeof ref === "function") {
          ref(node);
        } else {
          (ref as React.MutableRefObject<HTMLSelectElement | HTMLInputElement | null>).current = node;
        }
      }
    };

    // Radio buttons for 2-4 options
    if (mode === "radio") {
      return (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {label}
            {required && <span className="text-red-500 ml-1" aria-label="required">*</span>}
          </label>
          <div className="space-y-2" role="radiogroup" aria-describedby={describedBy} aria-invalid={error ? "true" : "false"} aria-required={required}>
            {options.map((opt, index) => {
              const optId = `${inputId}_${opt.value}`;
              const isFirst = index === 0;
              return (
                <div key={opt.value} className="flex items-start">
                  <input
                    {...registerProps}
                    ref={isFirst ? mergedRef : undefined}
                    type="radio"
                    id={optId}
                    value={opt.value}
                    name={name}
                    required={required && isFirst}
                    aria-describedby={describedBy}
                    aria-invalid={error ? "true" : "false"}
                    aria-required={required}
                    className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <label htmlFor={optId} className="ml-2 block text-sm text-gray-700 cursor-pointer">
                    {opt.label}
                  </label>
                </div>
              );
            })}
          </div>
          {helpText && (
            <p id={helpId} className="mt-1 text-sm text-gray-500">
              {helpText}
            </p>
          )}
          {error && (
            <p
              id={errorId}
              role="alert"
              className="mt-1 text-sm text-red-600"
            >
              {error}
            </p>
          )}
        </div>
      );
    }

    // Checkboxes for multiple selection
    if (mode === "checkbox") {
      return (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {label}
            {required && <span className="text-red-500 ml-1" aria-label="required">*</span>}
          </label>
          <div className="space-y-2" role="group" aria-describedby={describedBy} aria-invalid={error ? "true" : "false"} aria-required={required}>
            {options.map((opt, index) => {
              const optId = `${inputId}_${opt.value}`;
              const isFirst = index === 0;
              return (
                <div key={opt.value} className="flex items-start">
                  <input
                    {...registerProps}
                    ref={isFirst ? mergedRef : undefined}
                    type="checkbox"
                    id={optId}
                    value={opt.value}
                    name={name}
                    aria-describedby={describedBy}
                    aria-invalid={error ? "true" : "false"}
                    className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor={optId} className="ml-2 block text-sm text-gray-700 cursor-pointer">
                    {opt.label}
                  </label>
                </div>
              );
            })}
          </div>
          {helpText && (
            <p id={helpId} className="mt-1 text-sm text-gray-500">
              {helpText}
            </p>
          )}
          {error && (
            <p
              id={errorId}
              role="alert"
              className="mt-1 text-sm text-red-600"
            >
              {error}
            </p>
          )}
        </div>
      );
    }

    // Default: Dropdown/Select
    return (
      <div className="mb-6">
        <label
          htmlFor={inputId}
          className="block text-sm font-bold text-purple-900 mb-2.5 tracking-tight"
        >
          {label}
          {required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
        </label>
        <select
          {...registerProps}
          ref={mergedRef as React.Ref<HTMLSelectElement>}
          id={inputId}
          required={required}
          aria-describedby={describedBy}
          aria-invalid={error ? "true" : "false"}
          aria-required={required}
          className={`w-full px-5 py-3.5 border-2 rounded-2xl focus-ring transition-all duration-300 text-base appearance-none bg-white/80 backdrop-blur-sm cursor-pointer input-unique ${
            error 
              ? "border-pink-400 bg-pink-50/50 focus:border-pink-500 focus:ring-pink-200" 
              : "border-purple-200 hover:border-purple-300 focus:border-purple-500 focus:ring-purple-100"
          }`}
          style={{
            backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%238b5cf6' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
            backgroundPosition: 'right 1rem center',
            backgroundRepeat: 'no-repeat',
            backgroundSize: '1.25em 1.25em',
            paddingRight: '3rem'
          }}
        >
          <option value="">Select {label}</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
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

SelectInput.displayName = "SelectInput";
