/**
 * FormCard component - renders dynamic form inside chat
 */
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormSpec, FormField, Message } from "../lib/types";
import { createFormSchema } from "../lib/validators";
import { focusFirstInvalid } from "../lib/a11y";
import {
  TextInput,
  SliderInput,
  DateRangeInput,
  DateInput,
  SelectInput,
  BooleanInput,
  NumberInput,
} from "./inputs";
import { useState } from "react";
import { chatSubmit } from "../lib/api";

export interface FormCardProps {
  formSpec: FormSpec;
  sessionId: string;
  onSubmitSuccess?: (messages: Message[]) => void;
  onCancel?: () => void;
}

export function FormCard({
  formSpec,
  sessionId,
  onSubmitSuccess,
  onCancel,
}: FormCardProps) {
  const schema = createFormSchema(formSpec);
  
  // Initialize default values - sliders start at min value, booleans default to false
  // Radio buttons and selects default to empty string (not null/undefined) to avoid validation errors
  const defaultValues = formSpec.fields.reduce((acc: Record<string, unknown>, field: FormField) => {
    if (field.component === "slider" && field.min !== undefined) {
      acc[field.name] = field.min;
    } else if (field.component === "boolean") {
      acc[field.name] = false;
    } else if (field.component === "select") {
      // For single selection (radio/dropdown), default to empty string
      if (field.constraints?.multiple !== true) {
        acc[field.name] = "";
      } else {
        // For multiple selection (checkboxes), default to empty array
        acc[field.name] = [];
      }
    }
    return acc;
  }, {} as Record<string, unknown>);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues,
  });

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async (data: Record<string, unknown>) => {
    console.log("Form submission - data:", data);
    setSubmitError(null);
    try {
      const response = await chatSubmit({ sessionId, data });
      setIsSubmitted(true);
      if (onSubmitSuccess) {
        onSubmitSuccess(response.messages);
      }
    } catch (error) {
      console.error("Form submission error:", error);
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Failed to submit form. Please try again."
      );
      setIsSubmitted(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="bg-gradient-to-r from-emerald-50/80 to-green-50/80 backdrop-blur-sm border-2 border-emerald-300/50 rounded-2xl p-6 my-4 shadow-unique-lg animate-fade-in">
        <p className="text-emerald-800 flex items-center gap-3 font-semibold">
          <span className="flex items-center justify-center w-8 h-8 bg-emerald-500 rounded-full text-white text-lg" aria-hidden="true">✓</span>
          <span>All set! Your form has been submitted successfully.</span>
        </p>
      </div>
    );
  }

  if (!formSpec.fields || formSpec.fields.length === 0) {
    return null;
  }

  return (
    <div className="form-card rounded-3xl p-6 sm:p-8 my-4 shadow-unique-xl hover:shadow-unique-xl transition-all duration-300 w-full relative overflow-hidden">
      {/* Decorative gradient overlay */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-purple-200/20 to-pink-200/20 rounded-full blur-3xl -z-0"></div>
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-orange-200/20 to-pink-200/20 rounded-full blur-3xl -z-0"></div>
      
      <form
        onSubmit={handleSubmit(onSubmit, () => {
          // Focus first invalid on submit error
          const formElement = document.querySelector("form");
          focusFirstInvalid(formElement);
        })}
        noValidate
        aria-label={`${formSpec.formId} form`}
        className="w-full relative z-10"
      >
        <div className="mb-8 pb-5 border-b-2 border-purple-100/50 relative">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 mt-1">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center shadow-unique">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-gradient tracking-tight mb-1">Let's gather some details</h3>
              <p className="text-sm text-purple-800 font-medium">Just a few quick questions to get started</p>
            </div>
          </div>
        </div>
        {submitError && (
          <div className="mb-6 p-4 bg-red-50/80 backdrop-blur-sm border-2 border-red-300 rounded-2xl shadow-unique">
            <p className="text-red-800 text-sm font-semibold flex items-start gap-2" role="alert">
              <span className="text-red-500 text-lg">⚠</span>
              <span>{submitError}</span>
            </p>
          </div>
        )}
        <div className="space-y-6">
          {formSpec.fields.map((field: FormField) => {
            const fieldError = errors[field.name]?.message as string | undefined;
            const commonProps = {
              key: field.name,
              label: field.label,
              name: field.name,
              register: register(field.name),
              error: fieldError,
              required: field.required,
              helpText: field.helpText,
            };

            switch (field.component) {
              case "text":
                const inputType = field.name.toLowerCase().includes("email")
                  ? "email"
                  : field.name.toLowerCase().includes("phone")
                  ? "tel"
                  : "text";
                return (
                  <TextInput
                    {...commonProps}
                    placeholder={field.placeholder}
                    type={inputType}
                    pattern={field.pattern}
                  />
                );

              case "textarea":
                return (
                  <div className="mb-6 w-full">
                    <label
                      htmlFor={field.name}
                      className="block text-sm font-bold text-purple-900 mb-2.5 tracking-tight"
                    >
                      {field.label}
                      {field.required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
                    </label>
                    <textarea
                      {...register(field.name, { required: field.required })}
                      id={field.name}
                      placeholder={field.placeholder}
                      required={field.required}
                      rows={5}
                      aria-describedby={field.helpText ? `help_${field.name}` : fieldError ? `error_${field.name}` : undefined}
                      aria-invalid={fieldError ? "true" : "false"}
                      aria-required={field.required}
                      className={`w-full px-5 py-3.5 border-2 rounded-2xl focus-ring transition-all duration-300 text-base resize-y input-unique ${
                        fieldError 
                          ? "border-pink-400 bg-pink-50/50 focus:border-pink-500 focus:ring-pink-200" 
                          : "border-purple-200 bg-white/80 hover:border-purple-300 focus:border-purple-500 focus:ring-purple-100"
                      }`}
                    />
                    {field.helpText && (
                      <p id={`help_${field.name}`} className="mt-2.5 text-sm text-purple-800 leading-relaxed">
                        {field.helpText}
                      </p>
                    )}
                    {fieldError && (
                      <p
                        id={`error_${field.name}`}
                        role="alert"
                        className="mt-2.5 text-sm text-pink-600 font-semibold flex items-center gap-1.5"
                      >
                        <span className="text-pink-500">⚠</span>
                        {fieldError}
                      </p>
                    )}
                  </div>
                );

              case "date":
                return <DateInput {...commonProps} />;

              case "dateRange":
                return (
                  <Controller
                    key={field.name}
                    name={field.name}
                    control={control}
                    render={({ field: controllerField }) => {
                      console.log(`Controller for ${field.name} - value:`, controllerField.value);
                      console.log(`Controller for ${field.name} - onChange:`, typeof controllerField.onChange);
                      
                      // Type guard and conversion for dateRange value
                      const dateRangeValue = (() => {
                        const val = controllerField.value;
                        if (!val || typeof val !== "object") {
                          return undefined;
                        }
                        // Check if it's already the correct format
                        if ("start" in val && "end" in val && 
                            typeof (val as any).start === "string" && 
                            typeof (val as any).end === "string") {
                          return val as { start: string; end: string };
                        }
                        return undefined;
                      })();
                      
                      return (
                        <DateRangeInput
                          label={field.label}
                          name={field.name}
                          value={dateRangeValue}
                          onChange={controllerField.onChange}
                          onBlur={controllerField.onBlur}
                          error={fieldError}
                          required={field.required}
                          helpText={field.helpText}
                        />
                      );
                    }}
                  />
                );

              case "slider":
                return (
                  <SliderInput
                    {...commonProps}
                    watch={watch}
                    setValue={setValue}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                  />
                );

              case "number":
              case "currency":
                return (
                  <NumberInput
                    {...commonProps}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                  />
                );

              case "boolean":
                return <BooleanInput {...commonProps} />;

              case "select":
                // Ensure options are provided for select component
                if (!field.options || field.options.length === 0) {
                  console.warn(`Select field "${field.name}" is missing options, rendering as text input`);
                  return (
                    <TextInput
                      {...commonProps}
                      placeholder={field.placeholder}
                      type="text"
                    />
                  );
                }
                // Check if multiple selection is enabled
                const isMultiple = field.constraints?.multiple === true;
                // Determine render mode: radio for 2-4 options, checkbox for multiple, select for more
                const optionCount = field.options.length;
                let renderMode: "select" | "radio" | "checkbox" = "select";
                if (isMultiple) {
                  renderMode = "checkbox";
                } else if (optionCount >= 2 && optionCount <= 4) {
                  renderMode = "radio";
                }
                
                // For radio buttons, use Controller to handle single selection properly
                if (renderMode === "radio" && !isMultiple && field.options) {
                  const radioOptions = field.options; // Store for TypeScript
                  return (
                    <Controller
                      key={field.name}
                      name={field.name}
                      control={control}
                      rules={{ required: field.required }}
                      render={({ field: controllerField }) => {
                        return (
                          <div className="mb-6">
                            <label className="block text-sm font-bold text-purple-900 mb-3 tracking-tight">
                              {field.label}
                              {field.required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
                            </label>
                            <div className="space-y-3" role="radiogroup">
                              {radioOptions.map((opt) => {
                                const optId = `select_${field.name}_${opt.value}`;
                                const isChecked = controllerField.value === opt.value;
                                return (
                                  <div key={opt.value} className="flex items-center group cursor-pointer p-3 rounded-xl border-2 transition-all duration-200 hover:bg-purple-50/50 hover:border-purple-200" style={{ borderColor: isChecked ? '#8b5cf6' : '#e9d5ff' }}>
                                    <input
                                      type="radio"
                                      id={optId}
                                      name={controllerField.name}
                                      value={opt.value}
                                      checked={isChecked}
                                      onChange={() => controllerField.onChange(opt.value)}
                                      onBlur={controllerField.onBlur}
                                      className="h-5 w-5 text-purple-600 focus:ring-purple-500 border-purple-300 cursor-pointer transition-all duration-200"
                                    />
                                    <label 
                                      htmlFor={optId} 
                                      className={`ml-3 block text-sm cursor-pointer transition-colors duration-200 flex-1 ${
                                        isChecked 
                                          ? "text-purple-900 font-bold" 
                                          : "text-purple-700 hover:text-purple-900"
                                      }`}
                                    >
                                      {opt.label}
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                            {field.helpText && (
                              <p className="mt-2.5 text-sm text-purple-800 leading-relaxed">{field.helpText}</p>
                            )}
                            {fieldError && (
                              <p role="alert" className="mt-2.5 text-sm text-pink-600 font-semibold flex items-center gap-1.5">
                                <span className="text-pink-500">⚠</span>
                                {fieldError}
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                  );
                }
                
                // For multiple checkboxes, use Controller to handle array values
                if (renderMode === "checkbox" && isMultiple && field.options) {
                  const checkboxOptions = field.options; // Store for TypeScript
                  return (
                    <Controller
                      key={field.name}
                      name={field.name}
                      control={control}
                      rules={{ required: field.required }}
                      render={({ field: controllerField }) => {
                        const handleCheckboxChange = (value: string, checked: boolean) => {
                          const currentValue = (controllerField.value as string[]) || [];
                          if (checked) {
                            controllerField.onChange([...currentValue, value]);
                          } else {
                            controllerField.onChange(currentValue.filter((v) => v !== value));
                          }
                        };
                        
                        return (
                          <div className="mb-6">
                            <label className="block text-sm font-bold text-purple-900 mb-3 tracking-tight">
                              {field.label}
                              {field.required && <span className="text-pink-500 ml-1.5 font-bold" aria-label="required">*</span>}
                            </label>
                            <div className="space-y-3" role="group">
                              {checkboxOptions.map((opt) => {
                                const optId = `select_${field.name}_${opt.value}`;
                                const isChecked = ((controllerField.value as string[]) || []).includes(opt.value);
                                return (
                                  <div key={opt.value} className="flex items-center group cursor-pointer p-3 rounded-xl border-2 transition-all duration-200 hover:bg-purple-50/50 hover:border-purple-200" style={{ borderColor: isChecked ? '#8b5cf6' : '#e9d5ff', backgroundColor: isChecked ? 'rgba(139, 92, 246, 0.05)' : 'transparent' }}>
                                    <input
                                      type="checkbox"
                                      id={optId}
                                      checked={isChecked}
                                      onChange={(e) => handleCheckboxChange(opt.value, e.target.checked)}
                                      onBlur={controllerField.onBlur}
                                      className="h-5 w-5 text-purple-600 focus:ring-purple-500 border-purple-300 rounded cursor-pointer transition-all duration-200"
                                    />
                                    <label 
                                      htmlFor={optId} 
                                      className={`ml-3 block text-sm cursor-pointer transition-colors duration-200 flex-1 ${
                                        isChecked 
                                          ? "text-purple-900 font-bold" 
                                          : "text-purple-700 hover:text-purple-900"
                                      }`}
                                    >
                                      {opt.label}
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                            {field.helpText && (
                              <p className="mt-2.5 text-sm text-purple-800 leading-relaxed">{field.helpText}</p>
                            )}
                            {fieldError && (
                              <p role="alert" className="mt-2.5 text-sm text-pink-600 font-semibold flex items-center gap-1.5">
                                <span className="text-pink-500">⚠</span>
                                {fieldError}
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                  );
                }
                
                return (
                  <SelectInput
                    {...commonProps}
                    options={field.options}
                    multiple={isMultiple}
                    renderAs={renderMode}
                  />
                );

              default:
                return null;
            }
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mt-10 pt-6 border-t-2 border-purple-100/50">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary w-full sm:w-auto px-8 py-4 text-white rounded-2xl focus-ring disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-base disabled:transform-none"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Submitting...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                Submit
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </span>
            )}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-8 py-4 bg-white/80 backdrop-blur-sm text-purple-700 rounded-2xl border-2 border-purple-200 hover:border-purple-300 hover:bg-white focus-ring font-semibold text-base transition-all duration-200 shadow-sm hover:shadow-unique"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
