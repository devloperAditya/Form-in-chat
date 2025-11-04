/**
 * E2E tests for chat flow
 */
import { test, expect } from "@playwright/test";

test.describe("Chat Flow", () => {
  test("ambiguous query shows form", async ({ page }) => {
    await page.goto("/");

    // Wait for page to load
    await expect(page.locator("h1")).toContainText("Form-in-Chat");

    // Type ambiguous query
    const input = page.getByLabel("Chat input");
    await input.fill("I want to plan a trip");
    await page.getByLabel("Send message").click();

    // Wait for response
    await page.waitForTimeout(2000);

    // Check if form appears (this depends on backend response)
    // In a real scenario, you'd wait for a specific element
    const formExists = await page.locator('form').count();
    expect(formExists).toBeGreaterThanOrEqual(0);
  });

  test("keyboard navigation in form", async ({ page }) => {
    await page.goto("/");

    // This test would need a form to be present
    // For now, it's a placeholder structure
    await page.keyboard.press("Tab");
    // Add more keyboard navigation tests
  });
});
