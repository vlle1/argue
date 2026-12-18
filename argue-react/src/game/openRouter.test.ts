import { parseArgumentSource, parseVerdict, requestArgumentSource } from "./openRouter";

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

test("parses an argument source with grouped premises", () => {
  expect(
    parseArgumentSource(
      JSON.stringify({
        statements: ["A is true.", "B is true.", "Therefore C."],
        inferences: [{ premises: [0, 1], conclusion: 2 }],
      })
    )
  ).toEqual({
    statements: ["A is true.", "B is true.", "Therefore C."],
    inferences: [{ premises: [0, 1], conclusion: 2 }],
  });
});

test("parses JSON fences and removes duplicate premise indexes", () => {
  expect(
    parseArgumentSource(
      '```json\n{"statements":["A","B"],"inferences":[{"premises":[0,0],"conclusion":1}]}\n```'
    ).inferences
  ).toEqual([{ premises: [0], conclusion: 1 }]);
});

test.each([
  "not json",
  JSON.stringify({ statements: [], inferences: [] }),
  JSON.stringify({
    statements: ["A", "B"],
    inferences: [{ premises: [2], conclusion: 1 }],
  }),
  JSON.stringify({
    statements: ["A"],
    inferences: [{ premises: [0], conclusion: 0 }],
  }),
])("rejects invalid argument structures: %s", (content) => {
  expect(() => parseArgumentSource(content)).toThrow();
});

test("requests a structured argument from the selected model", async () => {
  const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: '{"statements":["A","B"],"inferences":[{"premises":[0],"conclusion":1}]}',
          },
        },
      ],
    }),
  } as Response);

  await expect(
    requestArgumentSource({
      apiKey: "test-key",
      model: "test/model",
      markdown: "# Argument\nA, therefore B.",
    })
  ).resolves.toEqual({
    statements: ["A", "B"],
    inferences: [{ premises: [0], conclusion: 1 }],
  });
  const [, request] = fetchMock.mock.calls[0];
  expect(JSON.parse(String(request?.body)).model).toBe("test/model");
  fetchMock.mockRestore();
});
