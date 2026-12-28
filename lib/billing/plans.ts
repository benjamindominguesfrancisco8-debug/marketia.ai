export type PlanKey = "starter" | "pro" | "business";
export type BillingPeriod = "monthly" | "quarterly" | "annual";
export type PaymentMethod = "pix" | "card";

export const PLAN_CATALOG = {
  starter: { name: "Starter", monthlyCents: 1999, generations: 100, brands: 1,
    features: ["100 gerações por mês", "Criador de conteúdo completo", "Estratégias básicas", "Planejamento básico", "1 marca"] },
  pro: { name: "Pro", monthlyCents: 2999, generations: 300, brands: 3,
    features: ["300 gerações por mês", "Estratégias avançadas", "Análise de métricas", "Análise básica da concorrência", "Planejamento completo", "3 marcas"] },
  business: { name: "Business", monthlyCents: 4999, generations: 1000, brands: 10,
    features: ["1.000 gerações por mês", "Todos os recursos Pro", "Análise avançada da concorrência", "10 marcas"] },
} as const;

export function calculatePriceCents(plan: PlanKey, period: BillingPeriod) {
  const monthly = PLAN_CATALOG[plan].monthlyCents;
  if (period === "monthly") return monthly;
  if (period === "quarterly") return Math.round(monthly * 3 * 0.95);
  return Math.round(monthly * 12 * 0.8);
}

export function periodMonths(period: BillingPeriod) {
  return period === "monthly" ? 1 : period === "quarterly" ? 3 : 12;
}

export function getPeriodEnd(start: Date, period: BillingPeriod) {
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + periodMonths(period));
  return end;
}

export function formatBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
