/**
 * Unit tests for rules-based slot detection
 */
import { describe, it, expect } from "vitest";
import { detectSlotsWithRules } from "./rules";

describe("Rules Detector", () => {
  it("should detect dates", () => {
    const result = detectSlotsWithRules("I want to travel on March 15, 2024");
    expect(result.slots.length).toBeGreaterThan(0);
    expect(result.slots.some((s) => s.type === "date")).toBe(true);
  });

  it("should detect currency", () => {
    const result = detectSlotsWithRules("My budget is $5000");
    expect(result.slots.some((s) => s.name === "budget")).toBe(true);
  });

  it("should detect email", () => {
    const result = detectSlotsWithRules("Contact me at user@example.com");
    expect(result.slots.some((s) => s.type === "email")).toBe(true);
  });

  it("should detect location", () => {
    const result = detectSlotsWithRules("I want to go to New York");
    expect(result.slots.some((s) => s.type === "location")).toBe(true);
  });
});
