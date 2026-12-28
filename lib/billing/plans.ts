export type PlanKey = "starter" | "pro" | "business";
export type BillingPeriod = "monthly" | "quarterly" | "annual";
export type PaymentMethod = "pix" | "card";

export const FREE_PLAN = { name: "Free", generations: 10, strategies: 10, brands: 1, features: ["10 gerações de conteúdo por mês", "10 estratégias básicas por mês", "Acesso à inteligência central", "Planejamento inicial", "1 marca"] } as const;

export const PLAN_CATALOG = {
  starter: { name: "Starter", monthlyCents: 1999, generations: 100, strategies: 100, brands: 1,
    features: ["100 gerações + 100 estratégias por mês", "Criador de conteúdo completo", "Estratégias básicas", "Planejamento básico", "1 marca"] },
  pro: { name: "Pro", monthlyCents: 2999, generations: 300, strategies: 300, brands: 3,
    features: ["300 gerações + 300 estratégias por mês", "Estratégias avançadas", "Análise de métricas", "Análise básica da concorrência", "Planejamento completo", "3 marcas"] },
  business: { name: "Business", monthlyCents: 4999, generations: 1000, strategies: 1000, brands: 10,
    features: ["1.000 gerações + 1.000 estratégias por mês", "Todos os recursos Pro", "Análise avançada da concorrência", "10 marcas"] },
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
  const months = periodMonths(period);
  const day = start.getUTCDate();
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1, start.getUTCHours(), start.getUTCMinutes(), start.getUTCSeconds(), start.getUTCMilliseconds()));
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

export function formatBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}
