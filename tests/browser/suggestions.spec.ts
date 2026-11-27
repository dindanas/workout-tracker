import { test, expect } from "@playwright/test";
import { initialData } from "../../src/domain/model";
import { transition } from "../../src/domain/transitions";
test.use({ hasTouch: true, isMobile: true });
test("touch typing replaces gray suggestions without deleting digits; Done accepts untouched values", async ({
  page,
  request,
}) => {
  await request.get("/__test/a");
  const context = {
    now: "2026-11-26T10:00:00.000Z",
    day: "2026-11-26",
    seed: "prior",
  };
  let data = initialData();
  data.settings.programRevision = 1;
  data = transition(
    data,
    { type: "start", routineId: data.routines[0].id },
    context,
  );
  const old = data.sessions[0];
  data = transition(
    data,
    {
      type: "session",
      id: old.id,
      change: (s) => {
        Object.assign(s.exercises[0].sets[0], {
          weight: "50",
          reps: "12",
          completedAt: context.now,
        });
      },
    },
    context,
  );
  data = transition(data, { type: "finish", id: old.id }, context);
  data = transition(
    data,
    { type: "start", routineId: data.routines[0].id },
    {
      ...context,
      seed: "new",
      day: "2026-11-27",
      now: "2026-11-27T10:00:00.000Z",
    },
  );
  await page.addInitScript((data) => {
    localStorage.setItem(
      "workout-tracker/v2",
      JSON.stringify({ revision: 1, writer: "fixture", data }),
    );
  }, data);
  await page.goto("http://127.0.0.1:4173/workout-tracker/");
  const weight = page.getByRole("textbox", {
    name: "Bench press, exercise 1, set 1 weight in kg",
    exact: true,
  });
  const reps = page.getByRole("textbox", {
    name: "Bench press, exercise 1, set 1 reps",
    exact: true,
  });
  await expect(weight).toHaveClass(/is-suggested/);
  await expect(reps).toHaveClass(/is-suggested/);
  await reps.tap();
  await expect(reps).toHaveValue("12");
  await reps.pressSequentially("17");
  await expect(reps).toHaveValue("17");
  await expect(reps).not.toHaveClass(/is-suggested/);
  await expect(weight).toHaveClass(/is-suggested/);
  await page
    .getByRole("button", {
      name: "Complete Bench press, exercise 1, set 1",
      exact: true,
    })
    .tap();
  await expect(weight).toHaveValue("50");
  await expect(weight).not.toHaveClass(/is-suggested/);
  await expect(
    page.getByRole("button", {
      name: "Uncomplete Bench press, exercise 1, set 1",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
});
