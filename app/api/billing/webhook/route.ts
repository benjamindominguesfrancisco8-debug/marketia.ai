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
  if (!dataId || !["payment", "subscription_preapproval", "subscription_authorized_payment"].includes(String(topic))) return NextResponse.json({ received: true });
  if (!validSignature(request.headers.get("x-signature"), request.headers.get("x-request-id"), dataId, secret)) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  const admin = createAdminClient();
  let providerPaymentId = "";
  let providerSubscriptionId: string | null = null;
  let paymentData: any = null;

  if (topic === "payment") {
    providerPaymentId = dataId;
  } else if (topic === "subscription_authorized_payment") {
    const chargeResponse = await fetch(`https://api.mercadopago.com/authorized_payments/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (!chargeResponse.ok) return NextResponse.json({ error: "Não foi possível consultar a cobrança recorrente." }, { status: 502 });
    const charge = await chargeResponse.json();
    providerSubscriptionId = String(charge.preapproval_id || "");
    if (!providerSubscriptionId || !charge.payment?.id) return NextResponse.json({ received: true });
    
    providerPaymentId = String(charge.payment.id);
  } else {
    providerSubscriptionId = dataId;
    const subscriptionResponse = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (!subscriptionResponse.ok) return NextResponse.json({ error: "Não foi possível consultar a assinatura." }, { status: 502 });
    const subscriptionData = await subscriptionResponse.json();
    const { data: relatedPayment } = await admin.from("billing_payments")
      .select("id,organization_id,billing_period,plan_key,provider_subscription_id")
      .eq("provider_subscription_id", dataId).maybeSingle();
    if (!relatedPayment) return NextResponse.json({ error: "Assinatura ainda não vinculada ao pedido local." }, { status: 503 });
    if (subscriptionData.status === "cancelled" || subscriptionData.status === "paused") {
      await admin.from("billing_subscriptions").update({
        status: subscriptionData.status === "cancelled" ? "canceled" : "past_due",
        updated_at: new Date().toISOString(),
      }).eq("organization_id", relatedPayment.organization_id).eq("provider", "mercadopago");
      return NextResponse.json({ received: true });
    }
    if (subscriptionData.status === "authorized") {
      await admin.from("billing_subscriptions").update({
        status: "pending",
        updated_at: new Date().toISOString(),
      }).eq("organization_id", relatedPayment.organization_id)
        .eq("provider", "mercadopago").eq("status", "past_due");
    }
    if (subscriptionData.status !== "authorized") return NextResponse.json({ received: true });
    const chargesResponse = await fetch(`https://api.mercadopago.com/authorized_payments/search?preapproval_id=${encodeURIComponent(dataId)}&limit=15&offset=0`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (!chargesResponse.ok) return NextResponse.json({ error: "Não foi possível consultar a cobrança da assinatura." }, { status: 502 });
    const charges = await chargesResponse.json();
    const approvedCharge = Array.isArray(charges.results)
      ? charges.results.find((item: any) => item?.payment?.status === "approved" && item?.payment?.id)
      : null;
    if (!approvedCharge) return NextResponse.json({ received: true });
    providerPaymentId = String(approvedCharge.payment.id);
  }

  const providerResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(providerPaymentId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!providerResponse.ok) return NextResponse.json({ error: "Não foi possível consultar o pagamento." }, { status: 502 });
  paymentData = await providerResponse.json();

  let localPaymentQuery = admin.from("billing_payments").select("*");
  if (providerSubscriptionId) localPaymentQuery = localPaymentQuery.eq("provider_subscription_id", providerSubscriptionId);
  else if (typeof paymentData.external_reference === "string") localPaymentQuery = localPaymentQuery.eq("external_reference", paymentData.external_reference);
  else return NextResponse.json({ received: true });
  const { data: localPayment, error } = await localPaymentQuery.maybeSingle();
  if (error || !localPayment) return NextResponse.json({ error: "Pagamento ainda não localizado no pedido local." }, { status: 503 });

  const amountCents = Math.round(Number(paymentData.transaction_amount) * 100);
  if (paymentData.currency_id !== "BRL" || amountCents !== localPayment.amount_cents) {
    console.error("[billing] Payment amount/currency mismatch", localPayment.id);
    return NextResponse.json({ error: "Valor ou moeda divergente." }, { status: 409 });
  }

  const status = String(paymentData.status || "");
  if (status === "refunded" || status === "charged_back") {
    const now = new Date().toISOString();
    await admin.from("billing_payments").update({
      status, provider_payment_id: providerPaymentId, updated_at: now,
    }).eq("id", localPayment.id);
    await admin.from("billing_subscriptions").update({
      status: "canceled", current_period_end: now, updated_at: now,
    }).eq("organization_id", localPayment.organization_id).eq("provider", "mercadopago");
    return NextResponse.json({ received: true, entitlementRevoked: true });
  }
  if (status !== "approved") {
    const mapped = status === "rejected" ? "rejected" : status === "cancelled" ? "cancelled" : "pending";
    await admin.from("billing_payments").update({ status: mapped, provider_payment_id: providerPaymentId, updated_at: new Date().toISOString() }).eq("id", localPayment.id);
    return NextResponse.json({ received: true });
  }

  const { data: activation, error: activationError } = await admin.rpc("activate_billing_payment", {
    p_billing_payment_id: localPayment.id,
    p_provider_payment_id: providerPaymentId,
    p_amount_cents: amountCents,
  });
  if (activationError) {
    console.error("[billing] Atomic activation failed", activationError.message);
    return NextResponse.json({ error: "Pagamento aprovado, mas ativação pendente de reconciliação." }, { status: 500 });
  }
  return NextResponse.json({ received: true, activated: activation?.activated === true, duplicate: activation?.duplicate === true });
}
