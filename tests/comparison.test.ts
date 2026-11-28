import { expect, it } from "vitest";
import { matchingSets } from "../src/domain/analytics";
it("compares equal numbers of sets at each shared weight in recorded order", () => {
  const sets = (weight: number, reps: number[]) =>
    reps.map((n) => ({ weight, reps: n }));
  expect(
    matchingSets(
      [...sets(60, [12, 10, 7, 9]), ...sets(50, [8])],
      [...sets(60, [10, 10, 10]), ...sets(40, [15])],
    ),
  ).toEqual([{ weight: 60, count: 3, before: 29, after: 30 }]);
});
