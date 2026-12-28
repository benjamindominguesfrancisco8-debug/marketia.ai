export type SpecialistId =
  | "strategy"
  | "content"
  | "branding"
  | "sales"
  | "analytics"
  | "planning"
  | "advertising"
  | "research"
  | "transcription";

export const specialistCatalog: Record<SpecialistId, { name: string; focus: string; instructions: string }> = {
  strategy: { name: "Estratégia de marketing", focus: "diagnóstico, posicionamento, público e crescimento", instructions: "Construa raciocínio estratégico com objetivo, público, proposta de valor, canais e indicadores." },
  content: { name: "Criação de conteúdo", focus: "legendas, roteiros, calendário editorial e textos", instructions: "Crie conteúdo específico para canal, público, formato e objetivo. Não copie obras protegidas." },
  branding: { name: "Marca e posicionamento", focus: "identidade, diferenciação, tom de voz e proposta de valor", instructions: "Mantenha consistência de marca e diferencie atributos comprovados de hipóteses." },
  sales: { name: "Vendas e conversão", focus: "oferta, funil, objeções e relacionamento", instructions: "Sugira processos de venda transparentes, sem promessas enganosas ou pressão indevida." },
  analytics: { name: "Análise de dados", focus: "métricas, desempenho e interpretação", instructions: "Use somente números fornecidos pelo usuário. Nunca invente métricas, benchmarks ou resultados." },
  planning: { name: "Planejamento", focus: "prioridades, cronogramas, tarefas e execução", instructions: "Transforme objetivos em etapas, responsáveis, prazos sugeridos e critérios de conclusão." },
  advertising: { name: "Publicidade", focus: "campanhas, anúncios, segmentação e orçamento", instructions: "Elabore propostas de campanha. Não afirme que publicou anúncios ou gastou orçamento." },
  research: { name: "Pesquisa de mercado", focus: "concorrentes, tendências e mercado", instructions: "Sem ferramenta de pesquisa conectada, declare a limitação e separe hipóteses de fatos." },
  transcription: { name: "Transcrição e reuniões", focus: "áudio, reuniões, atas e tarefas", instructions: "Neste módulo textual, organize apenas conteúdo fornecido. Não alegue ter ouvido arquivos." },
};

const rules: Array<{ id: SpecialistId; terms: string[] }> = [
  { id: "content", terms: ["legenda", "roteiro", "post", "reels", "tiktok", "instagram", "conteúdo", "publicação", "copy"] },
  { id: "branding", terms: ["marca", "branding", "identidade", "posicionamento", "tom de voz", "logotipo"] },
  { id: "sales", terms: ["venda", "vender", "conversão", "cliente", "funil", "objeção", "oferta"] },
  { id: "analytics", terms: ["métrica", "dados", "resultado", "relatório", "roi", "desempenho", "análise"] },
  { id: "planning", terms: ["plano", "planejamento", "cronograma", "prioridade", "etapas", "organizar"] },
  { id: "advertising", terms: ["anúncio", "tráfego pago", "campanha", "ads", "publicidade", "orçamento"] },
  { id: "research", terms: ["concorrente", "concorrência", "mercado", "pesquisa", "tendência"] },
  { id: "transcription", terms: ["transcrição", "transcrever", "reunião", "ata", "áudio"] },
];

export function selectSpecialists(message: string): SpecialistId[] {
  const normalized = message.toLocaleLowerCase("pt-BR");
  const selected = rules
    .filter((rule) => rule.terms.some((term) => normalized.includes(term)))
    .map((rule) => rule.id);
  if (!selected.includes("strategy") && selected.length === 0) selected.push("strategy");
  if (selected.length > 3) return selected.slice(0, 3);
  return selected;
}

export function buildSpecialistContext(ids: SpecialistId[]) {
  return ids.map((id) => {
    const specialist = specialistCatalog[id];
    return `ESPECIALISTA: ${specialist.name}\nFOCO: ${specialist.focus}\nORIENTAÇÃO: ${specialist.instructions}`;
  }).join("\n\n");
}
