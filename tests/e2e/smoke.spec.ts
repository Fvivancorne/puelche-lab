import { expect, test } from "@playwright/test";

test.describe("Smoke E2E (LIDR Capa 3)", () => {
  test("home renders cleanly without console or runtime errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });

    const response = await page.goto("/");
    expect(response?.status() ?? 500).toBeLessThan(400);

    await expect(page.locator("body")).toBeVisible();
    const textLength = await page.evaluate(() => document.body.innerText.trim().length);
    expect(textLength).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});
