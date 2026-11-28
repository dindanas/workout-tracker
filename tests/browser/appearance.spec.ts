import { expect, test } from "@playwright/test";

test("appearance defaults to dark, persists offline, and follows device changes", async ({
  page,
  request,
  context,
}) => {
  await request.get("/__test/a");
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("./");
  const root = page.locator("html");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await expect(page.getByText("Offline ready", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const appearance = page.getByLabel("Appearance");
  await expect(appearance).toHaveValue("dark");
  await appearance.selectOption("light");
  await expect(root).toHaveCSS("color-scheme", "light");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    "#f4f3ee",
  );
  await context.setOffline(true);
  await page.reload();
  await expect(appearance).toHaveValue("light");
  await expect(root).toHaveCSS("color-scheme", "light");
  await appearance.selectOption("system");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("color-scheme", "light");
  await appearance.selectOption("dark");
  await expect(root).toHaveCSS("color-scheme", "dark");
});
