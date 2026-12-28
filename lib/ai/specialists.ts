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
  strategy: {
    name: "Estratégia de marketing",
    focus: "diagnóstico, posicionamento, público, proposta de valor e crescimento",
    instructions: "Defina o objetivo, identifique o público, formule a proposta de valor e conecte canais, prioridades e indicadores."
  },
  content: {
    name: "Criação de conteúdo",
    focus: "legendas, roteiros, calendário editorial, vídeos e textos",
    instructions: "Entregue conteúdo pronto para uso, adaptado ao canal, público, formato, tom de voz e objetivo. Não copie obras protegidas."
  },
  branding: {
    name: "Marca e posicionamento",
    focus: "identidade, diferenciação, nome, tom de voz e proposta de valor",
    instructions: "Construa uma identidade coerente e diferenciada. Não apresente hipóteses de marca como fatos comprovados."
  },
  sales: {
    name: "Vendas e conversão",
    focus: "oferta, funil, objeções, atendimento e relacionamento",
    instructions: "Sugira processos de venda claros e transparentes. Evite promessas enganosas, pressão indevida ou garantias de resultado."
  },
  analytics: {
    name: "Análise de dados",
    focus: "métricas, desempenho, relatórios e interpretação",
    instructions: "Analise apenas números fornecidos ou fontes consultadas. Nunca invente métricas, benchmarks, ROI ou resultados."
  },
  planning: {
    name: "Planejamento",
    focus: "prioridades, cronogramas, tarefas e execução",
    instructions: "Transforme objetivos em etapas práticas, com prioridade, responsável sugerido, prazo estimado e critério de conclusão."
  },
  advertising: {
    name: "Publicidade",
    focus: "campanhas, anúncios, segmentação e orçamento",
    instructions: "Proponha campanhas com público, mensagem, canal, orçamento estimado e indicadores. Não afirme que publicou anúncios ou gastou dinheiro."
  },
  research: {
    name: "Pesquisa de mercado",
    focus: "concorrentes, tendências, público e oportunidades",
    instructions: "Diferencie dados verificados de hipóteses. Sem ferramenta de pesquisa conectada, não invente concorrentes, preços ou tendências atuais."
  },
  transcription: {
    name: "Transcrição e reuniões",
    focus: "áudio, reuniões, atas, entrevistas e tarefas",
    instructions: "Organize somente o conteúdo fornecido. Não alegue ter ouvido ou transcrito arquivos que não foram enviados."
  },
};

const specialistRules: Array<{ id: SpecialistId; terms: string[] }> = [
  { id: "content", terms: ["legenda", "roteiro", "post", "postagem", "reels", "tiktok", "instagram", "conteudo", "publicacao", "copy", "carrossel", "youtube", "video", "calendario editorial"] },
  { id: "branding", terms: ["marca", "branding", "identidade", "posicionamento", "tom de voz", "logotipo", "logo", "slogan", "nome da empresa", "proposta de valor"] },
  { id: "sales", terms: ["venda", "vender", "conversao", "cliente", "clientes", "lead", "funil", "objecao", "oferta", "prospeccao", "atendimento", "precificacao"] },
  { id: "analytics", terms: ["metrica", "metricas", "dados", "resultado", "relatorio", "roi", "desempenho", "indicador", "taxa de conversao", "dashboard"] },
  { id: "planning", terms: ["plano", "planejamento", "cronograma", "prioridade", "etapas", "organizar", "organizar", "processo", "meta", "objetivo", "execucao"] },
  { id: "advertising", terms: ["anuncio", "anuncios", "trafego pago", "campanha paga", "ads", "google ads", "meta ads", "publicidade", "orcamento", "segmentacao"] },
  { id: "research", terms: ["concorrente", "concorrencia", "mercado", "pesquisa", "tendencia", "benchmarking", "nicho", "demanda", "oportunidade de mercado"] },
  { id: "transcription", terms: ["transcricao", "transcrever", "reuniao", "ata", "audio", "gravacao", "entrevista", "resumo da reuniao"] },
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const strategyTerms = ["estrategia", "estrategias", "estrategico", "estrategicos", "plano de marketing", "planejamento estrategico", "diagnostico", "posicionamento", "proposta de valor", "publico alvo", "concorrencia", "concorrente", "pesquisa de mercado", "crescimento", "go to market", "oportunidade de mercado", "analise de mercado"];

export function isStrategyRequest(message: string) {
  const normalized = " " + normalize(message) + " ";
  return strategyTerms.some((term) => normalized.includes(" " + normalize(term) + " "));
}

export function selectSpecialists(message: string): SpecialistId[] {
  const normalizedMessage = " " + normalize(message) + " ";
  const ranked = specialistRules
    .map((rule, index) => ({
      id: rule.id,
      index,
      score: rule.terms.reduce((score, term) => {
        const normalizedTerm = normalize(term);
        return score + (normalizedMessage.includes(" " + normalizedTerm + " ") ? 2 : 0);
      }, 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const selected = ranked.slice(0, 2).map((item) => item.id);
  if (isStrategyRequest(message)) return ["strategy", ...selected] as SpecialistId[];
  return (selected.length ? selected : ["strategy"]) as SpecialistId[];
}

export function buildSpecialistContext(ids: SpecialistId[]) {
  return ids.map((id) => {
    const specialist = specialistCatalog[id];
    return [
      "ESPECIALISTA: " + specialist.name,
      "FOCO: " + specialist.focus,
      "ORIENTAÇÃO: " + specialist.instructions,
    ].join("\n");
  }).join("\n\n");
}
