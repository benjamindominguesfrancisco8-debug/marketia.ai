type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export class AIProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}

export function getAIProviderConfigStatus() {
  const apiKeyConfigured = Boolean(process.env.AI_PROVIDER_API_KEY?.trim());
  const model = process.env.AI_MODEL?.trim() || "";
  return {
    apiKeyConfigured,
    modelConfigured: Boolean(model),
    model: model || null,
  };
}

export function isAIProviderConfigured() {
  const status = getAIProviderConfigStatus();
  return status.apiKeyConfigured && status.modelConfigured;
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (!part || typeof part !== "object" || !("text" in part)) return "";
      return typeof part.text === "string" ? part.text : "";
    })
    .join("")
    .trim();
}

export async function generateAIResponse(messages: ChatMessage[]) {
  const apiKey = process.env.AI_PROVIDER_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!apiKey) throw new AIProviderError("A chave do provedor de IA não está configurada na Vercel.");
  if (!model) throw new AIProviderError("O modelo de IA não está configurado na Vercel.");

  const configuredBaseUrl = process.env.AI_PROVIDER_BASE_URL?.trim()
    || "https://generativelanguage.googleapis.com/v1beta/openai";
  let endpoint: string;
  try {
    const base = new URL(configuredBaseUrl);
    if (base.protocol !== "https:") throw new Error("HTTPS required");
    endpoint = base.toString().replace(/\/+$/, "") + "/chat/completions";
  } catch {
    throw new AIProviderError("A URL do provedor de IA está inválida. Verifique AI_PROVIDER_BASE_URL.");
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 1800,
        messages,
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new AIProviderError(timedOut
      ? "A IA demorou demais para responder. Tente novamente."
      : "Não foi possível alcançar o provedor de IA. Verifique a conexão e tente novamente.");
  }

  if (!response.ok) {
    console.error("[MARKETIA.AI] Falha no provedor de IA:", {
      status: response.status,
      statusText: response.statusText,
      model,
    });
    if (response.status === 401 || response.status === 403) {
      throw new AIProviderError("O provedor recusou a chave de IA. O administrador precisa conferir a credencial na Vercel.");
    }
    if (response.status === 404) {
      throw new AIProviderError("O modelo ou endpoint configurado não foi encontrado. Confira AI_MODEL e AI_PROVIDER_BASE_URL.");
    }
    if (response.status === 429) {
      throw new AIProviderError("O provedor de IA atingiu o limite de uso. Aguarde um pouco e tente novamente.");
    }
    if (response.status >= 500) {
      throw new AIProviderError("O provedor de IA está temporariamente indisponível. Tente novamente.");
    }
    throw new AIProviderError("O provedor rejeitou a solicitação. Confira a configuração da IA na Vercel.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AIProviderError("O provedor retornou uma resposta inválida.");
  }

  if (!payload || typeof payload !== "object" || !("choices" in payload)) {
    throw new AIProviderError("O provedor retornou uma resposta em formato inesperado.");
  }

  const choices = (payload as {
    choices?: Array<{ message?: { content?: unknown } }>;
  }).choices;
  const content = extractText(choices?.[0]?.message?.content);
  if (!content) {
    throw new AIProviderError("O provedor não retornou texto. Tente reformular a solicitação.");
  }
  return content;
}
