import { parseVerdict } from "./openRouter";

test("parses an accepted answer", () => {
  expect(parseVerdict("[TRUE] The premise supports the conclusion.")).toEqual({
    accepted: true,
    explanation: "The premise supports the conclusion.",
  });
});

test("parses a rejected answer", () => {
  expect(parseVerdict("[FALSE] The assumptions do not establish it.")).toEqual({
    accepted: false,
    explanation: "The assumptions do not establish it.",
  });
});

test("rejects answers without a verdict marker", () => {
  expect(() => parseVerdict("It seems likely.")).toThrow(
    "Expected [TRUE] or [FALSE]"
  );
});
