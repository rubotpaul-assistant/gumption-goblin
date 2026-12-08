import { expect, test } from "@playwright/test";

test("draws, rates, and records a respectful request", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Gumption Goblin" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Draw a safe prompt" }).click();
  await expect(
    page.getByText("Accept no immediately and graciously."),
  ).toBeVisible();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByLabel("Outcome").selectOption("no");
  await page.getByLabel("After nervousness").fill("1");
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(
    page.getByText("Practice recorded. Respecting the answer is the win."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Attempt history" }).locator(".."),
  ).toContainText("no");
});
