/**
 * Generates FormSpec from missing required slots
 */
import { FormSpec, FormField, Slot, SlotType, ComponentType } from "../../../shared/zodTypes";

/**
 * Maps slot type to component type with intelligent selection based on constraints
 */
function slotTypeToComponent(slot: Slot): ComponentType {
  // Handle enum types with smart component selection
  if (slot.type === "enum") {
    if (slot.constraints?.options && Array.isArray(slot.constraints.options)) {
      const options = slot.constraints.options as Array<{ label: string; value: string }>;
      const optionCount = options.length;
      
      // Check if multiple selection is allowed
      if (slot.constraints.multiple === true) {
        return "select"; // Use select for multiple (checkboxes can be added later)
      }
      
      // For single selection: radio buttons for 2-4 options, select for more
      if (optionCount >= 2 && optionCount <= 4) {
        return "select"; // Will be rendered as radio buttons in frontend
      }
      // 5+ options use dropdown/select
      return "select";
    }
    // Fallback to select if options are missing
    return "select";
  }
  
  // Handle freeText with multiline constraint
  if (slot.type === "freeText" && slot.constraints?.multiline === true) {
    return "textarea";
  }
  
  // Handle boolean types
  if (slot.type === "boolean") {
    return "boolean"; // Renders as switch/toggle
  }
  
  // Standard type mappings
  switch (slot.type) {
    case "date":
      return "date";
    case "dateRange":
      return "dateRange";
    case "currency":
      // Check if should be slider (budget, price range, etc.)
      if (slot.name.toLowerCase().includes("budget") || 
          slot.name.toLowerCase().includes("price") ||
          slot.name.toLowerCase().includes("cost") ||
          slot.name.toLowerCase().includes("range")) {
        return "slider";
      }
      return "currency";
    case "number":
      // Check if should be slider (preferences, ranges, etc.)
      if (slot.constraints?.min !== undefined && slot.constraints?.max !== undefined) {
        const min = Number(slot.constraints.min);
        const max = Number(slot.constraints.max);
        // Use slider if range is reasonable (not too large)
        if (max - min <= 1000 && max > min) {
          return "slider";
        }
      }
      return "number";
    case "location":
      return "text";
    case "email":
      return "text";
    case "phone":
      return "text";
    case "url":
      return "text";
    default:
      return "text";
  }
}

/**
 * Generates a FormField from a slot
 */
function slotToFormField(slot: Slot): FormField {
  const component = slotTypeToComponent(slot);

  const field: FormField = {
    name: slot.name,
    label: slot.name
      .split(/(?=[A-Z])/)
      .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" "),
    component,
    required: slot.required,
  };

  // Add constraints for numeric types
  if (slot.type === "currency" || slot.type === "number") {
    if (slot.constraints?.min !== undefined) {
      field.min = Number(slot.constraints.min);
    }
    if (slot.constraints?.max !== undefined) {
      field.max = Number(slot.constraints.max);
    }
    if (slot.type === "currency") {
      field.step = 1;
    }
  }

  if (slot.type === "number" && slot.constraints?.step !== undefined) {
    field.step = Number(slot.constraints.step);
  }

  // Slider configuration for budget/currency/numeric ranges
  if (component === "slider") {
    field.min = field.min ?? (slot.type === "currency" ? 0 : 0);
    field.max = field.max ?? (slot.type === "currency" ? 10000 : 100);
    field.step = field.step ?? (slot.type === "currency" ? 100 : 1);
  }

  // Placeholders and help text
  if (slot.type === "location") {
    field.placeholder = "e.g., New York, NY";
    field.helpText = "Enter a city or location name";
  } else if (slot.type === "email") {
    field.placeholder = "your@email.com";
    field.pattern = "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$";
  } else if (slot.type === "phone") {
    field.placeholder = "(555) 123-4567";
  } else if (component === "textarea") {
    field.placeholder = "Enter your response here...";
  }

  if (slot.reason) {
    field.helpText = slot.reason;
  }

  // Enum options - MUST be provided for enum type
  if (slot.type === "enum") {
    if (slot.constraints?.options && Array.isArray(slot.constraints.options)) {
      const options = slot.constraints.options as Array<{ label: string; value: string }>;
      // Validate options format
      if (options.length > 0 && options.every(opt => opt.label && opt.value)) {
        field.options = options;
        // Store multiple flag in constraints for frontend to use
        if (slot.constraints.multiple === true) {
          field.constraints = { multiple: true };
        }
      } else {
        // Invalid options format - convert to text
        console.warn(`Enum slot "${slot.name}" has invalid options format, converting to text`);
        field.component = "text";
      }
    } else {
      // Missing options for enum - convert to text
      console.warn(`Enum slot "${slot.name}" is missing options, converting to text`);
      field.component = "text";
    }
  }

  return field;
}

/**
 * Generates FormSpec from missing required slots
 */
export function generateFormSpec(missingSlots: Slot[]): FormSpec {
  const formId = `form_${Date.now()}`;
  const fields = missingSlots.map(slotToFormField);

  return {
    formId,
    fields,
  };
}
