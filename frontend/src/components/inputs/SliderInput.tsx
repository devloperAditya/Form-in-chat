/**
 * Accessible slider input component with numeric display
 */
import { forwardRef } from "react";
import { UseFormRegisterReturn, UseFormWatch, UseFormSetValue } from "react-hook-form";

export interface SliderInputProps {
  label: string;
  name: string;
  register: UseFormRegisterReturn;
  watch: UseFormWatch<any>;
  setValue: UseFormSetValue<any>;
  error?: string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  helpText?: string;
  id?: string;
}

export const SliderInput = forwardRef<HTMLInputElement, SliderInputProps>(
  (
    {
      label,
      name,
      register,
      watch,
      setValue,
      error,
      min = 0,
      max = 1000,
      step = 1,
      required,
      helpText,
      id,
    },
    ref
  ) => {
    const inputId = id || `slider_${name}`;
    const helpId = helpText ? `help_${name}` : undefined;
    const errorId = error ? `error_${name}` : undefined;
    const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

    const value = watch(name);
    const displayValue = typeof value === "number" && !isNaN(value) ? value : min;
    const progress = ((displayValue - min) / (max - min)) * 100;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = Number(e.target.value);
      setValue(name, newValue, { shouldValidate: true, shouldDirty: true });
      register.onChange(e);
    };

    return (
      <div className="mb-6">
        <div className="flex justify-between items-center mb-5">
          <label
            htmlFor={inputId}
            className="block text-sm font-bold text-purple-900 tracking-tight"
          >
            {label}
            {required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
          </label>
          <span
            className="text-xl font-bold text-purple-900 bg-white px-6 py-2.5 rounded-xl shadow-unique border-2 border-purple-300 min-w-[100px] text-center"
            aria-live="polite"
            aria-atomic="true"
          >
            ${displayValue.toLocaleString()}
          </span>
        </div>
        <div className="relative py-3">
          <input
            ref={ref}
            id={inputId}
            name={name}
            type="range"
            min={min}
            max={max}
            step={step}
            value={displayValue}
            onChange={handleChange}
            onBlur={register.onBlur}
            required={required}
            aria-describedby={describedBy}
            aria-invalid={error ? "true" : "false"}
            aria-required={required}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={displayValue}
            className={`w-full h-3 bg-purple-100 rounded-full appearance-none cursor-pointer focus-ring transition-all duration-200 ${
              error ? "border-pink-500" : ""
            }`}
            style={{
              background: `linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${progress}%, #ec4899 ${progress}%, #f97316 ${progress}%, #e9d5ff ${progress}%, #e9d5ff 100%)`,
            }}
          />
          <style>{`
            #${inputId}::-webkit-slider-thumb {
              appearance: none;
              width: 22px;
              height: 22px;
              border-radius: 50%;
              background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 50%, #f97316 100%);
              cursor: pointer;
              box-shadow: 0 2px 8px rgba(139, 92, 246, 0.4), 0 0 0 2px white;
              transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }
            #${inputId}::-webkit-slider-thumb:hover {
              transform: scale(1.2);
              box-shadow: 0 4px 16px rgba(139, 92, 246, 0.5), 0 0 0 3px rgba(139, 92, 246, 0.2);
            }
            #${inputId}::-webkit-slider-thumb:active {
              transform: scale(1.15);
            }
            #${inputId}::-moz-range-thumb {
              width: 22px;
              height: 22px;
              border-radius: 50%;
              background: linear-gradient(135deg, #8b5cf6 0%, #ec4899 50%, #f97316 100%);
              cursor: pointer;
              border: 2px solid white;
              box-shadow: 0 2px 8px rgba(139, 92, 246, 0.4);
              transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }
            #${inputId}::-moz-range-thumb:hover {
              transform: scale(1.2);
              box-shadow: 0 4px 16px rgba(139, 92, 246, 0.5);
            }
            #${inputId}::-moz-range-thumb:active {
              transform: scale(1.15);
            }
          `}</style>
        </div>
        <div className="flex justify-between text-xs text-purple-800 mt-4 font-semibold">
          <span className="px-4 py-2 bg-purple-50/60 rounded-xl border-2 border-purple-200/50 shadow-sm">${min.toLocaleString()}</span>
          <span className="px-4 py-2 bg-purple-50/60 rounded-xl border-2 border-purple-200/50 shadow-sm">${max.toLocaleString()}</span>
        </div>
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

SliderInput.displayName = "SliderInput";
