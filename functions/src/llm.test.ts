/**
 * Unit tests for LLM helpers
 */
import { describe, it, expect } from "vitest";
import { trimHistory, buildSystemPromptWithSlots } from "./llm";

describe("LLM Helpers", () => {
  it("should trim history to last N messages", () => {
    const messages = Array.from({ length: 10 }, (_, i) => ({
      role: "user" as const,
      content: `Message ${i}`,
    }));

    const trimmed = trimHistory(messages, 5);
    expect(trimmed.length).toBe(5);
    expect(trimmed[0].content).toBe("Message 5");
    expect(trimmed[4].content).toBe("Message 9");
  });

  it("should build system prompt with slots", () => {
    const prompt = buildSystemPromptWithSlots("travel", [
      { name: "destination", value: "Paris" },
      { name: "budget", value: 2000 },
    ]);

    expect(prompt).toContain("travel");
    expect(prompt).toContain("destination");
    expect(prompt).toContain("Paris");
    expect(prompt).toContain("budget");
  });
});
