import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
test("library rows do not overlap and assignments open in an accessible mobile dialog", async ({
  page,
  request,
}) => {
  await request.get("/__test/a");
  await page.goto("http://127.0.0.1:4173/workout-tracker/");
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page
    .getByText("Exercise library & muscle assignments", { exact: true })
    .click();
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const rows = await page
      .locator(".exercise-library-list .list-button")
      .evaluateAll((elements) =>
        elements.map((e) => {
          const r = e.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: r.height };
        }),
      );
    expect(rows.length).toBeGreaterThan(70);
    expect(rows.every((r) => r.height >= 48)).toBe(true);
    expect(rows.every((r, i) => i === 0 || r.top >= rows[i - 1].bottom)).toBe(
      true,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByLabel("Search library").fill("Biceps curl");
  await page.getByRole("button", { name: "Biceps curl", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Biceps curl · muscle assignments");
  await expect(dialog).toContainText("Primary muscles: Biceps");
  await expect(
    dialog.getByRole("combobox", { name: "Biceps", exact: true }),
  ).not.toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  await mkdir("test-results", { recursive: true });
  await page.screenshot({
    path: "test-results/library-dialog.png",
    fullPage: true,
  });
  await dialog.getByRole("button", { name: "Close dialog" }).click();
  await expect(dialog).toHaveCount(0);
});
