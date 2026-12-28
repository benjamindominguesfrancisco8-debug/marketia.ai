import type { SpecialistId } from "@/lib/ai/specialists";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export class AIProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}

export function isAIProviderConfigured() {
  return Boolean(process.env.AI_PROVIDER_API_KEY && process.env.AI_MODEL);
}

export async function generateAIResponse(messages: ChatMessage[], specialists: SpecialistId[]) {
  const apiKey = process.env.AI_PROVIDER_API_KEY;
  const model = process.env.AI_MODEL;
  if (!apiKey || !model) throw new AIProviderError("O provedor de IA ainda não foi configurado.");

  const baseUrl = (process.env.AI_PROVIDER_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 1400,
        messages,
        metadata: { product: "marketia-ai", specialists: specialists.join(",") },
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new AIProviderError("Não foi possível alcançar o provedor de IA. Tente novamente.");
  }

  if (!response.ok) {
    const status = response.status;
    throw new AIProviderError(status === 429
      ? "O provedor de IA está com limite de uso. Aguarde um pouco."
      : status >= 500
        ? "O provedor de IA está temporariamente indisponível."
        : "A configuração do provedor de IA precisa ser verificada.");
  }
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || !("choices" in payload)) {
    throw new AIProviderError("O provedor retornou uma resposta em formato inesperado.");
  }
  const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> }).choices;
  const content = choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new AIProviderError("O provedor não retornou texto. Tente reformular a solicitação.");
  }
  return content.trim();
}
