/**
 * Rules-based slot detection (cheap, fast)
 * Uses chrono-node for dates and regex for other patterns
 */
import * as chrono from "chrono-node";
import { Slot } from "../../../shared/zodTypes";

export interface DetectionResult {
  slots: Slot[];
}

/**
 * Detects dates and date ranges in text using chrono-node
 */
function detectDates(text: string): Slot[] {
  const results: Slot[] = [];
  const parsed = chrono.parse(text);

  for (const match of parsed) {
    const startDate = match.start.date();
    const endDate = match.end?.date();

    if (endDate && startDate.getTime() !== endDate.getTime()) {
      // Date range
      results.push({
        name: "dateRange",
        type: "dateRange",
        required: false,
        confidence: 0.9,
        reason: "Detected date range via chrono",
        detectedValue: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
        },
      });
    } else if (startDate) {
      // Single date
      results.push({
        name: "departureDate",
        type: "date",
        required: false,
        confidence: 0.9,
        reason: "Detected date via chrono",
        detectedValue: startDate.toISOString(),
      });
    }
  }

  return results;
}

/**
 * Detects currency amounts (e.g., $500, 500 USD, 500 dollars)
 */
function detectCurrency(text: string): Slot[] {
  const currencyRegex = /\$(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(USD|dollars?|eur|euros?|gbp|pounds?)/gi;
  const matches = text.match(currencyRegex);

  if (!matches) return [];

  const amounts = matches.map((match) => {
    const numMatch = match.replace(/[^\d.,]/g, "").replace(/,/g, "");
    return parseFloat(numMatch);
  });

  const maxAmount = Math.max(...amounts);
  return [
    {
      name: "budget",
      type: "currency",
      required: false,
      confidence: 0.85,
      reason: "Detected currency amount",
      detectedValue: maxAmount,
      constraints: { currency: "USD" },
    },
  ];
}

/**
 * Detects email addresses
 */
function detectEmail(text: string): Slot[] {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex);

  if (!matches || matches.length === 0) return [];

  return [
    {
      name: "email",
      type: "email",
      required: false,
      confidence: 0.95,
      reason: "Detected email address",
      detectedValue: matches[0],
    },
  ];
}

/**
 * Detects phone numbers (basic US format)
 */
function detectPhone(text: string): Slot[] {
  const phoneRegex = /(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g;
  const matches = text.match(phoneRegex);

  if (!matches || matches.length === 0) return [];

  return [
    {
      name: "phone",
      type: "phone",
      required: false,
      confidence: 0.85,
      reason: "Detected phone number",
      detectedValue: matches[0],
    },
  ];
}

/**
 * Detects URLs
 */
function detectUrl(text: string): Slot[] {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const matches = text.match(urlRegex);

  if (!matches || matches.length === 0) return [];

  return [
    {
      name: "url",
      type: "url",
      required: false,
      confidence: 0.9,
      reason: "Detected URL",
      detectedValue: matches[0],
    },
  ];
}

/**
 * Detects location mentions (basic heuristic: capitalized words after keywords)
 */
function detectLocation(text: string): Slot[] {
  const locationKeywords = [
    "from",
    "to",
    "in",
    "at",
    "going to",
    "traveling to",
    "flying to",
    "departing from",
    "leaving from",
  ];
  const results: Slot[] = [];

  const lowerText = text.toLowerCase();

  for (const keyword of locationKeywords) {
    const index = lowerText.indexOf(keyword);
    if (index !== -1) {
      const afterKeyword = text.substring(index + keyword.length).trim();
      // Simple heuristic: take next 1-3 capitalized words
      const words = afterKeyword.split(/\s+/).slice(0, 3);
      const locationWords = words.filter(
        (w) => w[0] === w[0].toUpperCase() && /^[A-Za-z]+$/.test(w)
      );

      if (locationWords.length > 0) {
        const locationName = locationWords.join(" ");
        const slotName = keyword.includes("from") ? "origin" : "destination";

        results.push({
          name: slotName,
          type: "location",
          required: false,
          confidence: 0.7, // Lower confidence for heuristic
          reason: `Detected location after "${keyword}"`,
          detectedValue: locationName,
        });
      }
    }
  }

  return results;
}

/**
 * Main rules-based detection function
 * Returns high-confidence slots detected via cheap parsing
 */
export function detectSlotsWithRules(text: string): DetectionResult {
  const allSlots: Slot[] = [];

  // Run all detectors
  allSlots.push(...detectDates(text));
  allSlots.push(...detectCurrency(text));
  allSlots.push(...detectEmail(text));
  allSlots.push(...detectPhone(text));
  allSlots.push(...detectUrl(text));
  allSlots.push(...detectLocation(text));

  // Deduplicate by name (keep highest confidence)
  const slotMap = new Map<string, Slot>();
  for (const slot of allSlots) {
    const existing = slotMap.get(slot.name);
    if (!existing || slot.confidence > existing.confidence) {
      slotMap.set(slot.name, slot);
    }
  }

  return {
    slots: Array.from(slotMap.values()),
  };
}
