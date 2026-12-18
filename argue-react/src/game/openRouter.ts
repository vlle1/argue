export type Verdict = {
  accepted: boolean;
  explanation: string;
};

type OpenRouterResponse = {
  choices?: Array<{ message?: { content?: unknown } }>;
  error?: { message?: string };
};

export function parseVerdict(content: unknown): Verdict {
  if (typeof content !== "string") {
    throw new Error("OpenRouter returned no text response.");
  }

  const match = content.trim().match(/^\[(TRUE|FALSE)\]\s*([\s\S]*)$/i);
  if (!match) {
    throw new Error(
      "The selected model returned an unexpected answer. Expected [TRUE] or [FALSE]."
    );
  }

  return {
    accepted: match[1].toUpperCase() === "TRUE",
    explanation: match[2].trim(),
  };
}

export async function requestVerdict({
  apiKey,
  model,
  systemMessage,
  userMessage,
}: {
  apiKey: string;
  model: string;
  systemMessage: string;
  userMessage: string;
}): Promise<Verdict> {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: userMessage },
      ],
    }),
  });
  const data = (await response.json()) as OpenRouterResponse;

  if (!response.ok) {
    throw new Error(
      data.error?.message || `OpenRouter returned HTTP ${response.status}.`
    );
  }

  return parseVerdict(data.choices?.[0]?.message?.content);
}
