import {
  DEFAULT_AI_MODEL,
  deleteAISettings,
  readAISettings,
  saveAISettings,
} from "./aiSettings";

beforeEach(() => {
  localStorage.clear();
});

test("loads defaults when AI settings are not saved", () => {
  expect(readAISettings()).toEqual({ apiKey: "", model: DEFAULT_AI_MODEL });
});

test("saves and restores the API key and model", () => {
  const settings = { apiKey: "test-key", model: "test/model" };
  saveAISettings(settings);
  expect(readAISettings()).toEqual(settings);
});

test("deletes saved AI settings", () => {
  saveAISettings({ apiKey: "test-key", model: "test/model" });
  deleteAISettings();
  expect(readAISettings()).toEqual({ apiKey: "", model: DEFAULT_AI_MODEL });
});
