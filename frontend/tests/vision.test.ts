import { expect, test } from "vitest";
import { answer, dark, start, valid } from "../src/modes/vision/session";

test.each([[0, "white"], [0.99, "black"]] as const)("random %s chooses %s and keeps it through hits and misses", (roll, orientation) => {
  const session = start("Random", false, () => roll);
  expect(session.orientation).toBe(orientation);
  const hit = answer(session, session.target, () => 0);
  expect(hit).toMatchObject({ orientation, hits: 1, attempts: 1, last: true });
  expect(hit.target).not.toBe(session.target);
  const miss = answer(hit, session.target, () => 0.99);
  expect(miss).toMatchObject({ orientation, hits: 1, attempts: 2, last: false });
  expect(valid(JSON.parse(JSON.stringify(miss)))).toBe(true);
  expect(answer({ ...miss, ended: true }, miss.target)).toMatchObject({ attempts: 2 });
});
test("identifies both square colors and rejects damaged records", () => {
  expect(["a1", "c5", "h8"].every(dark)).toBe(true);
  expect(["a8", "f3", "h1"].some(dark)).toBe(false);
  expect(valid({ ...start(), target: "i9" })).toBe(false);
  expect(valid({ ...start(), hits: 1 })).toBe(false);
});

test("rejects feedback that contradicts the score", () => {
  expect(valid({ ...start(), attempts: 1, hits: 0, last: true })).toBe(false);
  expect(valid({ ...start(), attempts: 1, hits: 1, last: false })).toBe(false);
});
