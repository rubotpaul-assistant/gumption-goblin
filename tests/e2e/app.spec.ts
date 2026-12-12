import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
]) {
  test(`draw, retry, record and export at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Gumption Goblin" }),
    ).toBeVisible();
    const baseline = (await (await page.request.get("/api/attempts")).json())
      .data.items.length;
    const draw = page.getByRole("button", { name: "Draw a safe prompt" });
    await expect(draw).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(draw).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText(
      "Accept no immediately and graciously.",
    );
    const skip = page.getByRole("button", { name: "Skip freely" });
    await page.route("**/api/draws/*/skip", (route) => route.abort(), {
      times: 1,
    });
    await skip.click();
    await expect(page.getByRole("status")).toContainText("Couldn’t reach");
    await skip.click();
    await expect(page.getByRole("status")).toContainText("Skipped.");
    const rating = page.getByRole("button", { name: "2", exact: true });
    await rating.click();
    await expect(rating).toHaveAttribute("aria-pressed", "true");
    const outcome = page.getByLabel("Outcome");
    const save = page.getByRole("button", { name: "Save attempt" });
    await save.click();
    await expect(outcome).toBeFocused();
    await outcome.selectOption("no");
    const after = page.getByLabel("After nervousness");
    await save.click();
    await expect(after).toBeFocused();
    await after.fill("1");
    await save.click();
    await expect(page.getByRole("status")).toContainText("Practice recorded.");
    await expect(
      page.getByRole("heading", { name: "Attempt history" }).locator(".."),
    ).toContainText("no");
    await page.reload();
    await expect(draw).toBeEnabled();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Export local JSON" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe("gumption-export.json");
    const exported = JSON.parse(
      await readFile((await download.path())!, "utf8"),
    );
    expect(exported.attempts).toHaveLength(baseline + 1);
    expect(exported.attempts[0]).toMatchObject({
      before_rating: 2,
      after_rating: 1,
      outcome: "no",
    });
  });
}
