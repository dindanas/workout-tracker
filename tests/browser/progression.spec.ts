import { test, expect } from "@playwright/test";
import { initialData } from "../../src/domain/model";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
test("progression includes old history, reps and workload at the same weight, without internal IDs", async ({
  page,
  request,
}) => {
  await request.get("/__test/a");
  const data = initialData();
  data.settings.programRevision = 1;
  data.sessions = ["2025-01-15", "2026-11-26"].map((day, index) => ({
    id: `session-${index}`,
    routineId: data.routines[0].id,
    name: "Push",
    day,
    startedAt: `${day}T10:00:00.000Z`,
    finishedAt: `${day}T11:00:00.000Z`,
    status: "completed",
    exercises: [
      {
        id: `exercise-${index}`,
        exerciseId: data.exercises[0].id,
        routineItemId: null,
        name: "Bench press",
        muscles: data.exercises[0].muscles,
        skipped: false,
        sets: (index ? [17, 12] : [12, 10]).map((reps, si) => ({
          id: `set-${index}-${si}`,
          weight: "60",
          reps: String(reps),
          note: "",
          completedAt: `${day}T10:30:00.000Z`,
        })),
      },
    ],
  }));
  await page.addInitScript((data) => {
    localStorage.setItem(
      "workout-tracker/v2",
      JSON.stringify({ revision: 1, writer: "fixture", data }),
    );
  }, data);
  await page.goto("http://127.0.0.1:4173/workout-tracker/");
  await page.getByRole("button", { name: "History", exact: true }).click();
  const select = page.getByLabel("Exercise for progression");
  await expect(select.locator("option").last()).toHaveText("Bench press");
  await select.selectOption(data.exercises[0].id);
  await expect(page.getByLabel("Time range")).toHaveValue("0");
  await expect(
    page.getByRole("button", {
      name: "2025-01-15: 60 kg × 12 reps",
      exact: true,
    }),
  ).toBeVisible();
  const metrics = page.getByRole("group", { name: "Progression metrics" });
  await expect(
    metrics.getByRole("button", { name: /Heaviest weight/ }),
  ).toContainText("Same as previous workout");
  await expect(
    metrics.getByRole("button", { name: /Reps at that weight/ }),
  ).toContainText("+5 reps");
  await metrics.getByRole("button", { name: /Reps at that weight/ }).click();
  await expect(
    page.getByRole("button", { name: "2026-11-26: 17 reps", exact: true }),
  ).toBeVisible();
  await expect(
    metrics.getByRole("button", { name: /Total reps/ }),
  ).toContainText("29");
  await expect(
    metrics.getByRole("button", { name: /Load volume/ }),
  ).toContainText("1,740");
  await expect(
    metrics.getByRole("button", { name: /Completed sets/ }),
  ).toContainText("2 sets");
  await expect(page.locator(".progress-session")).toHaveCount(2);
  for (const width of [320, 390, 430, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  await mkdir("test-results", { recursive: true });
  await page.locator(".progression-panel").screenshot({
    path: "test-results/progression-mobile.png",
  });
});
