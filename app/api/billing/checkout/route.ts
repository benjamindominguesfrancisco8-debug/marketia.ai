import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { calculatePriceCents, PLAN_CATALOG, type BillingPeriod, type PaymentMethod, type PlanKey, periodMonths } from "@/lib/billing/plans";

export const runtime = "nodejs";
const schema = z.object({
  organizationId: z.string().uuid(),
  plan: z.enum(["starter", "pro", "business"]),
  period: z.enum(["monthly", "quarterly", "annual"]),
  method: z.enum(["pix", "card"]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  const email = auth?.claims?.email;
  if (authError || typeof userId !== "string") return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dados do plano inválidos." }, { status: 400 });
  const { organizationId, plan, period, method } = parsed.data as { organizationId: string; plan: PlanKey; period: BillingPeriod; method: PaymentMethod };

  const { data: allowed, error: permissionError } = await supabase.rpc("has_org_permission", {
    p_organization_id: organizationId, p_permission: "billing.manage",
  });
  if (permissionError || allowed !== true) return NextResponse.json({ error: "Somente o responsável pela cobrança pode contratar um plano." }, { status: 403 });
  if (typeof email !== "string" || !email.includes("@")) return NextResponse.json({ error: "Não foi possível validar o e-mail da conta." }, { status: 400 });

  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://marketia-ai-eight.vercel.app";
  if (!accessToken) return NextResponse.json({ error: "O provedor de pagamentos ainda não foi configurado pelo administrador." }, { status: 503 });

  let admin;
  try { admin = createAdminClient(); } catch { return NextResponse.json({ error: "O serviço de cobrança ainda não está configurado." }, { status: 503 }); }

  const amountCents = calculatePriceCents(plan, period);
  const { data: payment, error: insertError } = await admin.from("billing_payments").insert({
    organization_id: organizationId, user_id: userId, plan_key: plan, billing_period: period, amount_cents: amountCents,
  }).select("id,external_reference").single();
  if (insertError || !payment) return NextResponse.json({ error: "Não foi possível registrar a solicitação de pagamento." }, { status: 500 });

  try {
    let checkoutUrl = "";
    let providerSubscriptionId: string | null = null;
    if (method === "card") {
      const response = await fetch("https://api.mercadopago.com/preapproval", {
        method: "POST", cache: "no-store",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: `MARKETIA.AI ${PLAN_CATALOG[plan].name} - ${period}`,
          external_reference: payment.external_reference,
          payer_email: email,
          auto_recurring: {
            frequency: periodMonths(period), frequency_type: "months",
            transaction_amount: amountCents / 100, currency_id: "BRL",
          },
          back_url: `${siteUrl}/plans?subscription=return`,
          status: "pending",
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok || typeof data.init_point !== "string" || typeof data.id !== "string") {
        console.error("[billing] Mercado Pago subscription creation failed", response.status);
        throw new Error("Não foi possível iniciar a assinatura no cartão.");
      }
      checkoutUrl = data.init_point;
      providerSubscriptionId = data.id;
    } else {
      const response = await fetch("https://api.mercadopago.com/checkout/preferences", {
        method: "POST", cache: "no-store",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ id: payment.id, title: `MARKETIA.AI - ${PLAN_CATALOG[plan].name}`, description: `Acesso por ${periodMonths(period)} mês(es)`, quantity: 1, currency_id: "BRL", unit_price: amountCents / 100 }],
          payer: { email },
          external_reference: payment.external_reference,
          notification_url: `${siteUrl}/api/billing/webhook`,
          back_urls: {
            success: `${siteUrl}/plans?payment=return`,
            pending: `${siteUrl}/plans?payment=pending`,
            failure: `${siteUrl}/plans?payment=failed`,
          },
          auto_return: "approved",
          payment_methods: { excluded_payment_types: [{ id: "credit_card" }, { id: "debit_card" }, { id: "ticket" }, { id: "account_money" }] },
          metadata: { organization_id: organizationId, plan, period, payment_id: payment.id },
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok || typeof data.init_point !== "string") {
        console.error("[billing] Mercado Pago preference creation failed", response.status);
        throw new Error("Não foi possível gerar o checkout Pix.");
      }
      checkoutUrl = data.init_point;
    }

    const { error: updateError } = await admin.from("billing_payments").update({
      checkout_url: checkoutUrl, provider_subscription_id: providerSubscriptionId,
    }).eq("id", payment.id);
    if (updateError) throw new Error("O checkout foi criado, mas não foi possível registrar o pagamento.");
    return NextResponse.json({ checkoutUrl });
  } catch (error) {
    await admin.from("billing_payments").update({ status: "cancelled" }).eq("id", payment.id);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Falha ao iniciar o pagamento." }, { status: 502 });
  }
}
