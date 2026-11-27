import { test, expect, type Page } from "@playwright/test";
import { initialData } from "../../src/domain/model";
import { mkdir } from "node:fs/promises";
const base = "http://127.0.0.1:4173/workout-tracker/";
async function saved(page: Page) {
  await expect(page.getByRole("status")).toContainText("Saved locally");
}
async function start(page: Page) {
  await page.getByRole("button", { name: "Start Push", exact: true }).click();
}
async function log(page: Page, weight: string, reps: string) {
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 weight in kg",
      exact: true,
    })
    .fill(weight);
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 reps",
      exact: true,
    })
    .fill(reps);
  await page
    .getByRole("button", {
      name: "Complete Bench press, exercise 1, set 1",
      exact: true,
    })
    .click();
}
async function finish(page: Page) {
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page
    .getByRole("button", { name: "Finish & save", exact: true })
    .click();
  await saved(page);
}
// Keep the original regression flows on their starter routines; program migration has its own suite.
test.beforeEach(async ({ request, page }) => {
  const data = initialData();
  data.settings.programRevision = 1;
  await page.addInitScript((data) => {
    if (!localStorage.getItem("workout-tracker/v2"))
      localStorage.setItem(
        "workout-tracker/v2",
        JSON.stringify({ revision: 1, writer: "regression", data }),
      );
  }, data);
  await request.get("/__test/a");
});
test("daily mobile flow, correction, repeat, backup restore and invalid import", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  await page.goto(base);
  await start(page);
  await log(page, "-5", "abc");
  await expect(page.getByRole("alert")).toContainText("Enter a weight");
  await log(page, "60", "8");
  await saved(page);
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page.getByRole("button", { name: "Resume Push", exact: false }).click();
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Uncomplete Bench press, exercise 1, set 1",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await finish(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-item").first().click();
  await page
    .getByRole("button", { name: "Correct workout", exact: true })
    .click();
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 weight in kg",
      exact: true,
    })
    .fill("70");
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 reps",
      exact: true,
    })
    .fill("10");
  await page
    .getByRole("button", {
      name: "Complete Bench press, exercise 1, set 1",
      exact: true,
    })
    .click();
  await saved(page);
  await page.reload();
  await page.getByRole("button", { name: "Review changes" }).click();
  await page.getByRole("button", { name: "Save corrected workout" }).click();
  await page.getByRole("button", { name: "Repeat workout" }).click();
  await expect(page.locator(".previous-value").first()).toHaveText("70 × 10");
  await expect(
    page.getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 weight in kg",
      exact: true,
    }),
  ).toHaveValue("70");
  const weight = page.getByRole("textbox", {
    name: "Bench press, exercise 1, set 1 weight in kg",
    exact: true,
  });
  const reps = page.getByRole("textbox", {
    name: "Bench press, exercise 1, set 1 reps",
    exact: true,
  });
  const done = page.getByRole("button", {
    name: "Complete Bench press, exercise 1, set 1",
    exact: true,
  });
  await expect(reps).toHaveValue("10");
  await expect(weight).toHaveClass(/is-suggested/);
  await expect(reps).toHaveClass(/is-suggested/);
  await expect(done).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".set-block").first()).not.toHaveClass(
    /is-complete/,
  );
  await saved(page);
  await page.reload();
  await expect(weight).toHaveValue("70");
  await expect(reps).toHaveValue("10");
  await expect(reps).toHaveClass(/is-suggested/);
  // Tapping alone keeps the suggestion. Typing replaces the entire selected value.
  await reps.click();
  await expect(reps).toHaveValue("10");
  await reps.pressSequentially("17");
  await expect(reps).toHaveValue("17");
  await expect(reps).not.toHaveClass(/is-suggested/);
  await expect(weight).toHaveClass(/is-suggested/);
  await saved(page);
  await page.reload();
  await expect(reps).toHaveValue("17");
  await expect(reps).not.toHaveClass(/is-suggested/);
  await done.click();
  await expect(weight).not.toHaveClass(/is-suggested/);
  await expect(reps).not.toHaveClass(/is-suggested/);
  await expect(page.locator(".set-block").first()).toHaveClass(/is-complete/);
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Uncomplete Bench press, exercise 1, set 1",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await weight.fill("");
  await done.click();
  await expect(page.getByRole("alert")).toContainText("Enter a weight");
  await expect(weight).toHaveValue("");
  await weight.fill("75");
  await done.click();
  await finish(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const backup = await download;
  const path = await backup.path();
  await page.getByLabel("Choose backup to preview").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{broken"),
  });
  await expect(page.getByRole("alert")).toContainText("Nothing was changed");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("workout-tracker/v2")!).data.sessions
          .length,
    ),
  ).toBe(2);
  await page.getByLabel("Choose backup to preview").setInputFiles(path!);
  await expect(page.getByRole("dialog")).toContainText("2 finished workouts");
  await page.getByRole("button", { name: "Confirm replacement" }).click();
  await saved(page);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(page.locator(".history-item")).toHaveCount(2);
  await mkdir("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/history.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("routine and empty workout, long names, narrow/large text/desktop, keyboard", async ({
  page,
}) => {
  await page.goto(base);
  await page.getByRole("button", { name: "Start empty", exact: false }).click();
  await page
    .getByRole("button", { name: "+ Add exercise", exact: true })
    .click();
  const longName =
    "Single-leg Romanian deadlift with a slow eccentric and pause";
  await page.getByLabel("Search or new exercise name").fill(longName);
  await page.getByRole("button", { name: `Create “${longName}”` }).click();
  await page
    .getByRole("textbox", {
      name: `${longName}, exercise 1, set 1 weight in kg`,
      exact: true,
    })
    .fill("0");
  await page
    .getByRole("textbox", {
      name: `${longName}, exercise 1, set 1 reps`,
      exact: true,
    })
    .fill("12");
  await page
    .getByRole("button", {
      name: `Complete ${longName}, exercise 1, set 1`,
      exact: true,
    })
    .click();
  for (const width of [360, 430, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addStyleTag({ content: "html { font-size: 32px !important; }" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe(
    "BODY",
  );
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page.getByRole("button", { name: "+ New routine" }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Gym day");
  await page.getByRole("button", { name: "Save name" }).click();
  await page.getByRole("button", { name: "Edit Gym day" }).click();
  await page.getByRole("button", { name: "Duplicate routine" }).click();
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit Gym day (copy)", exact: true }),
  ).toBeVisible();
});
test("save failure keeps draft and export, retry succeeds; tab conflict preserves losing edits", async ({
  page,
  context,
}) => {
  await page.goto(base);
  await saved(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    (window as unknown as { restore: () => void }).restore = () => {
      Storage.prototype.setItem = original;
    };
    Storage.prototype.setItem = () => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await start(page);
  await expect(page.getByRole("status")).toContainText("Not saved");
  await expect(
    page.getByRole("button", { name: "Export current edits" }),
  ).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { restore: () => void }).restore(),
  );
  await page.getByRole("button", { name: "Retry save" }).click();
  await saved(page);
  const second = await context.newPage();
  await second.goto(base);
  await saved(second);
  // Both edits are queued before the 180 ms debounce; Web Locks chooses one winner.
  await Promise.all([
    page.evaluate(() => {
      (
        document.querySelector('input[type="date"]') as HTMLInputElement
      ).focus();
    }),
    second.evaluate(() => {
      (
        document.querySelector('input[type="date"]') as HTMLInputElement
      ).focus();
    }),
  ]);
  await Promise.all([
    page
      .getByRole("textbox", {
        name: "Bench press, exercise 1, set 1 reps",
        exact: true,
      })
      .fill("8"),
    second
      .getByRole("textbox", {
        name: "Bench press, exercise 1, set 1 reps",
        exact: true,
      })
      .fill("9"),
  ]);
  await expect
    .poll(
      async () =>
        (await page.getByRole("status").innerText()) +
        (await second.getByRole("status").innerText()),
    )
    .toContain("Another tab");
  await second.close();
});
test("offline production reopen and asset responses", async ({
  page,
  context,
}) => {
  await page.goto(base);
  await expect(page.getByRole("status")).toContainText("Offline ready");
  await start(page);
  await log(page, "60", "8");
  await saved(page);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Uncomplete Bench press, exercise 1, set 1",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () => {
      try {
        const response = await fetch("./assets/missing.js");
        return (
          response.headers.get("content-type")?.includes("text/html") ?? false
        );
      } catch {
        return false;
      }
    }),
  ).toBe(false);
  await page.screenshot({
    path: "docs/screenshots/workout.png",
    fullPage: true,
  });
  await context.setOffline(false);
});
test("real old worker upgrade and two new builds preserve active work and unrelated caches", async ({
  page,
  request,
}) => {
  await request.get("/__test/legacy");
  await page.goto(base);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.evaluate(async () => {
    const cache = await caches.open("another-app-cache");
    await cache.put("/another-app", new Response("keep"));
  });
  await request.get("/__test/a");
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg!.update();
  });
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await caches.keys()).some((key) =>
          key.startsWith("workout-tracker-app-"),
        ),
      ),
    )
    .toBe(true);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Ready when you are." }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).includes("another-app-cache"),
    ),
  ).toBe(true);
  await start(page);
  await log(page, "70", "10");
  await saved(page);
  await request.get("/__test/b");
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg!.update();
  });
  await expect(
    page.getByRole("button", { name: "Save & update" }),
  ).toBeVisible();
  // An edit made immediately before the update must be flushed before activation/reload.
  await page
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 reps",
      exact: true,
    })
    .fill("11");
  await Promise.all([
    page.waitForEvent("load"),
    page.getByRole("button", { name: "Save & update" }).click(),
  ]);
  await expect(
    page.getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 reps",
      exact: true,
    }),
  ).toHaveValue("11");
  await expect(page.getByRole("status")).toContainText("Offline ready");
  await page.reload();
  await expect(
    page.getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 reps",
      exact: true,
    }),
  ).toHaveValue("11");
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).includes("another-app-cache"),
    ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/screenshots/update.png",
    fullPage: true,
  });
});

test("keyboard dialog navigation, semantic destinations, and automated accessibility", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await page.goto(base);
  await mkdir("docs/screenshots", { recursive: true });
  await page.screenshot({ path: "docs/screenshots/start.png", fullPage: true });
  for (const tab of ["Workout", "Routines", "History", "Settings"]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(
      page.getByRole("button", { name: tab, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  }
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  const opener = page.getByRole("button", { name: "+ New routine" });
  await opener.click();
  await expect(
    page.getByRole("textbox", { name: "Name", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Save name" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Close dialog" }),
  ).toBeFocused();
  const dialogScan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(dialogScan.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Settings", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.goto(base);
  await start(page);
  await log(page, "60.5", "8");
  const workoutScan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(workoutScan.violations).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: "docs/screenshots/desktop.png",
    fullPage: true,
  });
});

test("set notes, removal/undo, exercise skip/reorder/reuse and routine defaults", async ({
  page,
}) => {
  await page.goto(base);
  await start(page);
  await log(page, "60", "8");
  const bench = page.getByRole("region", {
    name: "Bench press, exercise 1",
    exact: true,
  });
  await bench.getByText("Notes & set options", { exact: true }).click();
  await bench
    .getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 note",
      exact: true,
    })
    .fill("Controlled tempo");
  await bench
    .getByRole("button", {
      name: "Remove Bench press, exercise 1, set 1",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Undo last change" }).click();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Uncomplete Bench press, exercise 1, set 1",
      exact: true,
    }),
  ).toBeVisible();
  await bench
    .getByText("Notes & set options · notes added", { exact: true })
    .click();
  await expect(
    bench.getByRole("textbox", {
      name: "Bench press, exercise 1, set 1 note",
      exact: true,
    }),
  ).toHaveValue("Controlled tempo");
  await bench.getByLabel("Options for Bench press, exercise 1").click();
  await bench
    .getByRole("button", { name: "Skip exercise", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Skip exercise", exact: true })
    .click();
  await expect(bench).toContainText("Skipped for this workout");
  await bench
    .locator(".skip-message")
    .getByRole("button", { name: "Unskip", exact: true })
    .click();
  await bench.getByRole("button", { name: "Move down" }).click();
  await expect(page.locator(".exercise-card").first()).toContainText(
    "Overhead press",
  );
  await page
    .getByRole("button", { name: "+ Add exercise", exact: true })
    .click();
  await page.getByLabel("Search or new exercise name").fill("Bench");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Bench press.*Reuse/ })
    .click();
  await expect(page.locator(".exercise-card")).toHaveCount(4);
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page.getByRole("button", { name: "Edit Push", exact: true }).click();
  await page.getByLabel("Default sets for Bench press").selectOption("1");
  await page
    .getByRole("button", { name: "Rename Bench press", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill("Paused bench");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByLabel("Default sets for Paused bench")).toHaveValue(
    "1",
  );
  await page.getByRole("button", { name: /Resume Push/ }).click();
  await expect(
    page.getByRole("heading", { name: "Bench press", exact: true }).first(),
  ).toBeVisible();
});

test("unreadable stored data stays intact on the recovery screen", async ({
  page,
}) => {
  await page.goto(base);
  await saved(page);
  await page.evaluate(() =>
    localStorage.setItem("workout-tracker/v2", "{broken-log"),
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Your log needs attention" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export stored content" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("workout-tracker/v2")),
  ).toBe("{broken-log");
  await page.getByRole("button", { name: "Retry opening" }).click();
  await expect(
    page.getByRole("heading", { name: "Your log needs attention" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("workout-tracker/v2")),
  ).toBe("{broken-log");
});

test("active exercises add three sets, replace with related choices, swipe/remove and undo", async ({
  page,
}) => {
  await page.goto(base);
  await start(page);
  const bench = page.getByRole("region", {
    name: "Bench press, exercise 1",
    exact: true,
  });
  await bench.getByLabel("Options for Bench press, exercise 1").click();
  await bench
    .getByRole("button", { name: "Replace exercise", exact: true })
    .click();
  const picker = page.getByRole("dialog");
  await expect(picker.locator(".list-button").first()).toContainText(
    "Suggested",
  );
  await picker.getByRole("button", { name: /Dumbbell chest press/ }).click();
  const replacement = page.getByRole("region", {
    name: "Dumbbell chest press, exercise 1",
    exact: true,
  });
  await expect(replacement.locator(".set-row")).toHaveCount(3);
  await expect(replacement.locator(".set-row input").first()).toHaveValue("");
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(bench).toBeVisible();
  await page
    .getByRole("button", { name: "+ Add exercise", exact: true })
    .click();
  await page.getByLabel("Search or new exercise name").fill("Face pulls");
  await page
    .getByRole("button", { name: "Create “Face pulls”", exact: true })
    .click();
  const face = page.getByRole("region", {
    name: "Face pulls, exercise 4",
    exact: true,
  });
  await expect(face.locator(".set-row")).toHaveCount(3);
  await face.getByLabel("Options for Face pulls, exercise 4").click();
  await face
    .getByRole("button", { name: "Replace exercise", exact: true })
    .click();
  await expect(
    picker.getByRole("button", { name: /Rear delt dumbbell row/ }),
  ).toContainText("Suggested");
  await picker.getByRole("button", { name: /Rear delt dumbbell row/ }).click();
  const rear = page.getByRole("region", {
    name: "Rear delt dumbbell row, exercise 4",
    exact: true,
  });
  await rear.scrollIntoViewIfNeeded();
  const box = await rear.getByRole("heading").boundingBox();
  await page.mouse.move(box!.x + 180, box!.y + 10);
  await page.mouse.down();
  await page.mouse.move(box!.x + 40, box!.y + 10, { steps: 10 });
  await page.mouse.up();
  await page
    .getByRole("button", {
      name: "Remove Rear delt dumbbell row from workout",
      exact: true,
    })
    .click();
  await expect(page.locator(".exercise-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo last change" }).click();
  await expect(rear).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(rear.locator(".set-row")).toHaveCount(3);
  await page.getByRole("button", { name: "Routines", exact: true }).click();
  await page.getByRole("button", { name: "Edit Push", exact: true }).click();
  await expect(page.getByLabel("Default sets for Bench press")).toHaveValue(
    "3",
  );
  await expect(
    page.getByText("Rear delt dumbbell row", { exact: true }),
  ).toHaveCount(0);
});
