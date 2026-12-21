import { expect, it } from "vitest";
import commentary from "../../fixtures/commentary.json";
import { observation } from "../src/agents/turn";

it.each(commentary.disclosures)("rejects disclosure %s", (about) => {
  expect(observation(about)).toBe(false);
});

it.each(commentary.observations)("accepts observation %s", (about) => {
  expect(observation(about)).toBe(true);
});
