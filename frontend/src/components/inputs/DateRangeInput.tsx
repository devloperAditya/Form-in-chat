/**
 * Accessible date range picker using DayPicker
 */
import { useState, useEffect, useRef } from "react";
import { DayPicker } from "react-day-picker";
import { format, parseISO } from "date-fns";
import "react-day-picker/dist/style.css";

export interface DateRangeInputProps {
  label: string;
  name: string;
  value?: { start: string; end: string } | undefined;
  onChange: (value: { start: string; end: string } | undefined) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  helpText?: string;
  id?: string;
}

export function DateRangeInput({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  required,
  helpText,
  id,
}: DateRangeInputProps) {
  const inputId = id || `daterange_${name}`;
  const helpId = helpText ? `help_${name}` : undefined;
  const errorId = error ? `error_${name}` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;

  const [selectedRange, setSelectedRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({ from: undefined, to: undefined });
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isOpen]);

  // Sync form value to local state
  useEffect(() => {
    console.log("DateRangeInput value changed:", value);
    if (value && typeof value === "object" && value.start && value.end) {
      try {
        const from = parseISO(value.start);
        const to = parseISO(value.end);
        if (!isNaN(from.getTime()) && !isNaN(to.getTime())) {
          setSelectedRange({ from, to });
        } else {
          setSelectedRange({ from: undefined, to: undefined });
        }
      } catch (e) {
        console.error("DateRangeInput parse error:", e);
        setSelectedRange({ from: undefined, to: undefined });
      }
    } else {
      setSelectedRange({ from: undefined, to: undefined });
    }
  }, [value]);

  const handleSelect = (range: { from?: Date; to?: Date } | undefined) => {
    console.log("DateRangeInput handleSelect called:", range);
    console.log("DateRangeInput onChange function:", typeof onChange);
    
    if (!range) {
      setSelectedRange({ from: undefined, to: undefined });
      console.log("DateRangeInput: Clearing value");
      onChange(undefined);
      onBlur?.();
      return;
    }

    // Update local state immediately for visual feedback
    setSelectedRange({ from: range.from, to: range.to });

    // Only update form value when both dates are selected
    if (range.from && range.to) {
      const newValue = {
        start: range.from.toISOString(),
        end: range.to.toISOString(),
      };
      console.log("DateRangeInput setting value:", newValue);
      console.log("DateRangeInput calling onChange with:", newValue);
      try {
        onChange(newValue);
        console.log("DateRangeInput onChange called successfully");
      } catch (error) {
        console.error("DateRangeInput onChange error:", error);
      }
      onBlur?.();
      setIsOpen(false);
    } else if (range.from) {
      // Only start date selected - update local state but don't call onChange yet
      // This is expected behavior - wait for end date
      console.log("DateRangeInput: Start date selected, waiting for end date");
    } else {
      // No dates - clear everything
      setSelectedRange({ from: undefined, to: undefined });
      onChange(undefined);
      onBlur?.();
    }
  };

  const displayValue =
    selectedRange.from && selectedRange.to
      ? `${format(selectedRange.from, "MMM d, yyyy")} - ${format(selectedRange.to, "MMM d, yyyy")}`
      : "";

  return (
    <div className="mb-6">
      <label
        htmlFor={inputId}
        className="block text-sm font-bold text-purple-900 mb-2.5 tracking-tight"
      >
        {label}
        {required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
      </label>
      <div className="relative" ref={containerRef}>
          <input
            id={inputId}
            type="text"
            readOnly
            value={displayValue}
            onClick={() => setIsOpen(!isOpen)}
            required={required}
            aria-describedby={describedBy}
            aria-invalid={error ? "true" : "false"}
            aria-required={required}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            placeholder="Select date range..."
            className={`w-full px-5 py-3.5 border-2 rounded-2xl focus-ring cursor-pointer transition-all duration-300 text-base bg-white/80 backdrop-blur-sm input-unique ${
              error 
                ? "border-pink-400 bg-pink-50/50 focus:border-pink-500 focus:ring-pink-200" 
                : "border-purple-200 hover:border-purple-300 focus:border-purple-500 focus:ring-purple-100"
            }`}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
            <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          {isOpen && (
            <div
              className="absolute z-50 mt-3 bg-white/95 backdrop-blur-md border-2 border-purple-200/50 rounded-3xl shadow-unique-xl p-6"
              role="dialog"
              aria-label={`${label} date picker`}
              onClick={(e) => e.stopPropagation()}
            >
              <DayPicker
                mode="range"
                selected={selectedRange}
                onSelect={handleSelect}
                numberOfMonths={2}
                className="rounded-xl"
              />
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="btn-primary px-6 py-2.5 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 font-semibold text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          )}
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
