export type AISettings = {
  apiKey: string;
  model: string;
};

export const DEFAULT_AI_MODEL = "openai/gpt-4o-mini";
const AI_SETTINGS_STORAGE_KEY = "argue-ai-settings-v1";

export function readAISettings(): AISettings {
  try {
    const stored = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!stored) return { apiKey: "", model: DEFAULT_AI_MODEL };

    const settings: unknown = JSON.parse(stored);
    if (
      settings &&
      typeof settings === "object" &&
      "apiKey" in settings &&
      "model" in settings &&
      typeof settings.apiKey === "string" &&
      typeof settings.model === "string"
    ) {
      return {
        apiKey: settings.apiKey,
        model: settings.model || DEFAULT_AI_MODEL,
      };
    }
  } catch {
    return { apiKey: "", model: DEFAULT_AI_MODEL };
  }
  return { apiKey: "", model: DEFAULT_AI_MODEL };
}

export function saveAISettings(settings: AISettings): void {
  localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function deleteAISettings(): void {
  localStorage.removeItem(AI_SETTINGS_STORAGE_KEY);
}
