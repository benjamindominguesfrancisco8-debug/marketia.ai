type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export class AIProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIProviderError";
  }
}

export function getAIProviderConfigStatus() {
  const apiKeyConfigured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const model = process.env.OPENAI_MODEL?.trim() || "";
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

function extractResponseText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const response = payload as {
    output_text?: unknown;
    output?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: unknown }>;
    }>;
  };

  if (typeof response.output_text === "string" && response.output_text.trim()) {
    return response.output_text.trim();
  }

  return (response.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((part) => part.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text as string)
    .join("\n")
    .trim();
}

export async function generateAIResponse(messages: ChatMessage[]) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!apiKey) throw new AIProviderError("A chave da OpenAI não está configurada na Vercel.");
  if (!model) throw new AIProviderError("O modelo da OpenAI não está configurado na Vercel.");

  const instructions = messages.find((message) => message.role === "system")?.content;
  const input = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role,
      content: [{ type: "input_text", text: message.content }],
    }));

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model,
        instructions,
        input,
        max_output_tokens: 1800,
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    throw new AIProviderError(timedOut
      ? "A OpenAI demorou demais para responder. Tente novamente."
      : "Não foi possível alcançar a OpenAI. Verifique a conexão e tente novamente.");
  }

  if (!response.ok) {
    let providerMessage = "";
    try {
      const errorPayload = await response.json() as { error?: { code?: string; type?: string } };
      providerMessage = errorPayload.error?.code || errorPayload.error?.type || "";
    } catch {
      // Não expõe o corpo bruto do provedor ao usuário.
    }
    console.error("[MARKETIA.AI] Falha na OpenAI:", {
      status: response.status,
      code: providerMessage,
      model,
    });
    if (response.status === 401 || response.status === 403) {
      throw new AIProviderError("A OpenAI recusou a chave. Confira OPENAI_API_KEY nas variáveis de ambiente da Vercel.");
    }
    if (response.status === 404) {
      throw new AIProviderError("O modelo configurado não foi encontrado ou não está disponível para este projeto. Confira OPENAI_MODEL.");
    }
    if (response.status === 429) {
      throw new AIProviderError("A OpenAI informou limite de uso ou falta de saldo/crédito. Confira o faturamento e os limites do projeto.");
    }
    if (response.status >= 500) {
      throw new AIProviderError("A OpenAI está temporariamente indisponível. Tente novamente.");
    }
    throw new AIProviderError("A OpenAI rejeitou a solicitação. Confira o modelo e as configurações da API.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AIProviderError("A OpenAI retornou uma resposta inválida.");
  }

  const content = extractResponseText(payload);
  if (!content) {
    throw new AIProviderError("A OpenAI não retornou texto. Tente reformular a solicitação.");
  }
  return content;
}
