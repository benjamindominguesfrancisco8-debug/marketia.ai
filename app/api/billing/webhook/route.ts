import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLAN_CATALOG, getPeriodEnd, type BillingPeriod, type PlanKey } from "@/lib/billing/plans";

export const runtime = "nodejs";
function validSignature(signature: string | null, requestId: string | null, dataId: string, secret: string) {
  if (!signature) return false;
  const parts = Object.fromEntries(signature.split(",").map((part) => {
    const [key, value] = part.trim().split("=");
    return [key, value];
  }));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId || ""};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const received = String(parts.v1);
  if (!/^[a-f0-9]{64}$/i.test(received)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex"));
}

export async function POST(request: Request) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!secret || !accessToken) return NextResponse.json({ error: "Webhook não configurado." }, { status: 503 });
  const url = new URL(request.url);
  const body = await request.json().catch(() => ({}));
  const dataId = url.searchParams.get("data.id") || body?.data?.id?.toString();
  const topic = url.searchParams.get("type") || body?.type;
  if (!dataId || topic !== "payment") return NextResponse.json({ received: true });
  if (!validSignature(request.headers.get("x-signature"), request.headers.get("x-request-id"), dataId, secret)) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  const providerResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!providerResponse.ok) return NextResponse.json({ error: "Não foi possível consultar o pagamento." }, { status: 502 });
  const paymentData = await providerResponse.json();
  const externalReference = paymentData.external_reference;
  if (typeof externalReference !== "string") return NextResponse.json({ received: true });
  const admin = createAdminClient();
  const { data: localPayment, error } = await admin.from("billing_payments")
    .select("*").eq("external_reference", externalReference).maybeSingle();
  if (error || !localPayment) return NextResponse.json({ received: true });

  const amountCents = Math.round(Number(paymentData.transaction_amount) * 100);
  if (paymentData.currency_id !== "BRL" || amountCents !== localPayment.amount_cents) {
    console.error("[billing] Payment amount/currency mismatch", localPayment.id);
    return NextResponse.json({ error: "Valor ou moeda divergente." }, { status: 409 });
  }

  const status = String(paymentData.status || "");
  if (status !== "approved") {
    const mapped = status === "rejected" ? "rejected" : status === "cancelled" ? "cancelled" : "pending";
    await admin.from("billing_payments").update({ status: mapped, provider_payment_id: String(paymentData.id), updated_at: new Date().toISOString() }).eq("id", localPayment.id);
    return NextResponse.json({ received: true });
  }

  const now = new Date();
  const period = localPayment.billing_period as BillingPeriod;
  const plan = localPayment.plan_key as PlanKey;
  const end = getPeriodEnd(now, period);
  const limits = PLAN_CATALOG[plan];
  const { error: paymentUpdateError } = await admin.from("billing_payments").update({
    status: "approved", provider_payment_id: String(paymentData.id), approved_at: now.toISOString(), updated_at: now.toISOString(),
  }).eq("id", localPayment.id);
  if (paymentUpdateError) return NextResponse.json({ error: "Não foi possível atualizar o pagamento." }, { status: 500 });

  const { error: subscriptionError } = await admin.from("billing_subscriptions").upsert({
    organization_id: localPayment.organization_id,
    plan_key: plan,
    billing_period: period,
    status: "active",
    provider: "mercadopago",
    current_period_start: now.toISOString(),
    current_period_end: end.toISOString(),
    generations_limit: limits.generations,
    brands_limit: limits.brands,
    is_developer_grant: false,
    updated_at: now.toISOString(),
  }, { onConflict: "organization_id" });
  if (subscriptionError) {
    console.error("[billing] Subscription activation failed", subscriptionError.message);
    return NextResponse.json({ error: "Pagamento aprovado, mas ativação pendente de reconciliação." }, { status: 500 });
  }
  await admin.from("audit_logs").insert({
    organization_id: localPayment.organization_id, actor_user_id: localPayment.user_id,
    action: "billing.subscription_activated", resource_type: "subscription",
    resource_id: localPayment.organization_id, metadata: { payment_id: localPayment.id, plan, period, amount_cents: amountCents },
  });
  return NextResponse.json({ received: true, activated: true });
}
