import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const base = "http://127.0.0.1:4173/workout-tracker/";
const oldData = {
  version: 2,
  unit: "kg",
  exercises: [
    { id: "bench", name: "Bench press" },
    { id: "unknown", name: "My unusual machine" },
  ],
  routines: [
    {
      id: "push",
      name: "Push",
      items: [{ id: "item", exerciseId: "bench", defaultSets: 3 }],
    },
  ],
  sessions: [
    {
      id: "past",
      routineId: "push",
      name: "Push",
      day: "2026-11-09",
      startedAt: "2026-11-09T10:00:00Z",
      finishedAt: "2026-11-09T11:00:00Z",
      status: "completed",
      exercises: [
        {
          id: "past-bench",
          exerciseId: "bench",
          routineItemId: "item",
          name: "Bench press",
          skipped: false,
          sets: [
            {
              id: "past-set",
              weight: "60",
              reps: "10",
              note: "Preserve this",
              completedAt: "2026-11-09T10:10:00Z",
            },
          ],
        },
      ],
    },
  ],
  correction: null,
  settings: { restSeconds: 180 },
  timer: null,
};
test.beforeEach(async ({ request }) => {
  await request.get("/__test/a");
});
test("v2 migration, volume, progression, editable snapshots, old backup import and offline persistence", async ({
  page,
  context,
}) => {
  await page.addInitScript((data) => {
    if (!localStorage.getItem("workout-tracker/v2"))
      localStorage.setItem(
        "workout-tracker/v2",
        JSON.stringify({ revision: 4, writer: "old", data }),
      );
  }, oldData);
  await page.goto(base);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "View muscle volume" }).click();
  await page.getByLabel("Reference date").fill("2026-11-11");
  await expect(
    page.getByRole("button", { name: /Chest 1 1 direct/ }),
  ).toBeVisible();
  await page.getByLabel("Exercise for progression").selectOption("bench");
  await expect(page.getByLabel("Time range")).toHaveValue("0");
  await expect(
    page.getByText("All completed sets by session", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("details").filter({
      has: page.getByText("All completed sets by session", { exact: true }),
    }),
  ).not.toHaveAttribute("open", "");
  await expect(
    page.getByRole("button", {
      name: "2026-11-09: 60 kg × 10 reps",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page
    .getByText("Exercise library & muscle assignments", { exact: true })
    .click();
  await page.getByLabel("Search library").fill("Bench press");
  await page.getByRole("button", { name: "Bench press", exact: true }).click();
  await page.getByText("Edit muscle contributions", { exact: true }).click();
  await page
    .getByRole("combobox", { name: "Chest", exact: true })
    .selectOption("0");
  await page
    .getByRole("button", { name: "Save future assignments", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  const data = await page.evaluate(
    () => JSON.parse(localStorage.getItem("workout-tracker/v2")!).data,
  );
  expect(data.version).toBe(3);
  expect(data.sessions[0].exercises[0].muscles).toContainEqual({
    muscle: "Chest",
    credit: 1,
  });
  expect(
    data.exercises.find((e: { id: string }) => e.id === "unknown").muscles,
  ).toBeNull();
  await page
    .getByRole("button", { name: "Recalculate completed history…" })
    .click();
  await page
    .getByRole("button", { name: "Recalculate history", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const backup = JSON.stringify({
    format: "workout-tracker-backup",
    exportedAt: "2026-11-11T10:00:00Z",
    data: oldData,
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "old.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup),
  });
  await page.getByRole("button", { name: "Confirm replacement" }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await expect(page.getByText("Offline ready", { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-item").click();
  await expect(page.getByText("Preserve this")).toBeVisible();
});
test("mobile insights, accessible charts, persistent countdown, expiry and skip", async ({
  page,
}) => {
  await page.goto(base);
  await page.getByRole("button", { name: "Start Push 1", exact: true }).click();
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 2, set 1 weight in kg",
      exact: true,
    })
    .fill("60");
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 2, set 1 reps",
      exact: true,
    })
    .fill("8");
  await page
    .getByRole("button", {
      name: "Complete Bench press, exercise 2, set 1",
      exact: true,
    })
    .click();
  const timer = page.getByRole("complementary", {
    name: "Active rest countdown",
  });
  await expect(timer).toBeVisible();
  await page
    .getByRole("button", { name: "+ Add exercise", exact: true })
    .scrollIntoViewIfNeeded();
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(timer).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.reload();
  await expect(timer).toBeVisible();
  await timer.getByRole("button", { name: "Skip rest" }).click();
  await expect(timer).toHaveCount(0);
  await page.getByRole("button", { name: "View muscle volume" }).click();
  await expect(page.getByText("Chest: contributing exercises")).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  await page.screenshot({
    path: "test-results/v3-volume-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Start rest", exact: true }).click();
  await page.clock.install();
  await page.clock.fastForward(181000);
  await expect(timer).toHaveCount(0);
});
