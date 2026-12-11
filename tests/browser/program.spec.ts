import { test, expect } from "@playwright/test";
import { initialData } from "../../src/domain/model";
import { installProgram } from "../../src/domain/program";
import { transition } from "../../src/domain/transitions";
const base = "http://127.0.0.1:4173/workout-tracker/";
test.beforeEach(async ({ request }) => {
  await request.get("/__test/a");
});
test("five routines, targets, per-side labels, timed sets and persistence", async ({
  page,
}) => {
  await page.goto(base);
  await expect(page.locator(".routine-card")).toHaveCount(5);
  await page.getByRole("button", { name: "Start Push 2", exact: true }).click();
  const first = page.locator(".exercise-card").first();
  await expect(first.locator(".set-row")).toHaveCount(4);
  await expect(first).toContainText("Target: 12 reps");
  await expect(first.locator(".set-row input").nth(1)).toHaveValue("12");
  await page
    .getByRole("button", { name: "Discard workout", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Discard workout", exact: true })
    .click();
  await page.getByRole("button", { name: "Start Pull 2", exact: true }).click();
  await expect(
    page.locator(".exercise-card").first().locator(".set-row input").nth(1),
  ).toHaveValue("");
  await expect(page.locator(".exercise-card").last()).toContainText(
    "15 reps per side",
  );
  await page
    .getByRole("button", { name: "Discard workout", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Discard workout", exact: true })
    .click();
  await page.getByRole("button", { name: "Start Legs", exact: true }).click();
  const farmer = page.getByRole("region", {
    name: "Farmer’s walk, exercise 7",
    exact: true,
  });
  await expect(farmer.locator(".set-row")).toHaveCount(3);
  await expect(
    farmer.getByRole("textbox", {
      name: "Farmer’s walk, exercise 7, set 1 seconds",
      exact: true,
    }),
  ).toHaveValue("60");
  await farmer
    .getByRole("textbox", {
      name: "Farmer’s walk, exercise 7, set 1 weight in kg",
      exact: true,
    })
    .fill("20");
  await farmer
    .getByRole("button", {
      name: "Complete Farmer’s walk, exercise 7, set 1",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page
    .getByRole("button", { name: "Finish & save", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.reload();
  await expect(
    page.locator(".routine-card").filter({
      has: page.getByRole("heading", { name: "Legs", exact: true }),
    }),
  ).toContainText("Last completed");
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-item").first().click();
  await expect(page.locator(".history-sets")).toContainText("60 seconds");
});
test("import configures routines while preserving history and last-date continuity", async ({
  page,
}) => {
  const context = {
    now: "2026-11-26T10:00:00.000Z",
    day: "2026-11-26",
    seed: "backup",
  };
  let data = initialData();
  data = transition(
    data,
    { type: "start", routineId: data.routines[0].id },
    context,
  );
  const s = data.sessions[0];
  data = transition(
    data,
    {
      type: "session",
      id: s.id,
      change: (s) => {
        Object.assign(s.exercises[0].sets[0], {
          weight: "60",
          reps: "10",
          completedAt: context.now,
        });
      },
    },
    context,
  );
  data = transition(data, { type: "finish", id: s.id }, context);
  await page.goto(base);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Choose backup to preview").setInputFiles({
    name: "old.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "workout-tracker-backup",
        exportedAt: context.now,
        data,
      }),
    ),
  });
  await page
    .getByRole("button", { name: "Confirm replacement", exact: true })
    .click();
  await page.getByRole("button", { name: "Workout", exact: true }).click();
  const push = page.locator(".routine-card").filter({
    has: page.getByRole("heading", { name: "Push 1", exact: true }),
  });
  await expect(push.locator(".last-workout")).toContainText("26");
  await page.getByRole("button", { name: "Start Push 1", exact: true }).click();
  const bench = page.getByRole("region", {
    name: "Bench press, exercise 2",
    exact: true,
  });
  await expect(
    bench.getByRole("textbox", {
      name: "Bench press, exercise 2, set 1 weight in kg",
      exact: true,
    }),
  ).toHaveValue("60");
  await expect(
    bench.getByRole("textbox", {
      name: "Bench press, exercise 2, set 1 reps",
      exact: true,
    }),
  ).toHaveValue("10");
});
test("shows corrected names and original sets in existing workout history", async ({
  page,
}) => {
  const context = {
    now: "2026-11-26T10:00:00.000Z",
    day: "2026-11-26",
    seed: "exercise-name-upgrade",
  };
  let data = installProgram(initialData());
  delete data.settings.exerciseLabelRevision;
  const oldNames = new Map([
    ["Dumbbell reverse curl", { label: "Barbell wrist curl", kg: "6" }],
    ["Barbell wrist curl", { label: "Dumbbell reverse curl", kg: "20" }],
  ]);
  const weights = new Map(
    [...oldNames.values()].map(({ label, kg }) => [label, kg]),
  );
  for (const exercise of data.exercises)
    exercise.name = oldNames.get(exercise.name)?.label ?? exercise.name;
  const routine = data.routines.find((r) => r.name === "Pull 1")!;
  data = transition(data, { type: "start", routineId: routine.id }, context);
  const s = data.sessions[0];
  data = transition(
    data,
    {
      type: "session",
      id: s.id,
      change: (session) => {
        for (const exercise of session.exercises)
          if (weights.has(exercise.name))
            Object.assign(exercise.sets[0], {
              weight: weights.get(exercise.name)!,
              reps: "11",
              note: "Original set",
              completedAt: context.now,
            });
      },
    },
    context,
  );
  data = transition(data, { type: "finish", id: s.id }, context);
  await page.addInitScript((data) => {
    localStorage.setItem(
      "workout-tracker/v2",
      JSON.stringify({ revision: 1, writer: "before-rename", data }),
    );
  }, data);
  await page.goto(base);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-item").first().click();
  for (const [name, { kg }] of oldNames) {
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { name, exact: true }),
    });
    await expect(card).toContainText(`${kg} kg × 11 reps`);
    await expect(card).toContainText("Original set");
  }
});
