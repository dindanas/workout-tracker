import { expect, it } from "vitest";
import { initialData } from "../src/domain/model";
import { replacementOptions } from "../src/domain/replacements";

it.each([
  ["Face pulls", "Rear delt dumbbell row"],
  ["Barbell chest press", "Dumbbell chest press"],
  ["BB chest press", "Dumbbell chest press"],
  ["Lat pulldown (wide)", "Assisted pull-up"],
])("suggests related alternatives for %s", (name, replacement) => {
  const data = initialData();
  const source = { exerciseId: "source", name };
  data.exercises.push({ id: source.exerciseId, name, muscles: null });
  const options = replacementOptions(data, source);
  expect(options.find((e) => e.name === replacement)?.suggested).toBe(true);
  expect(options.every((e) => e.id !== source.exerciseId)).toBe(true);
  const firstOther = options.findIndex((e) => !e.suggested);
  expect(options.slice(firstOther).every((e) => !e.suggested)).toBe(true);
});
it("reuses saved alternatives and does not invent muscle matches for unknown names", () => {
  const data = initialData();
  data.exercises.push({ id: "db", name: "Rear delt DB row", muscles: null });
  const options = replacementOptions(data, {
    exerciseId: "face",
    name: "Face pulls",
  });
  expect(options.filter((e) => /rear delt/i.test(e.name))).toEqual([
    { id: "db", name: "Rear delt DB row", suggested: true, muscles: null },
  ]);
  expect(
    replacementOptions(data, {
      exerciseId: "custom",
      name: "My custom move",
    }).every((e) => !e.suggested),
  ).toBe(true);
});
