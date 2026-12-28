"use client";
import { useState, type FormEvent } from "react";
import { calculatePriceCents, formatBRL, FREE_PLAN, PLAN_CATALOG, type BillingPeriod, type PlanKey, type PaymentMethod } from "@/lib/billing/plans";

export default function BillingClient({ organizationId, currentPlan }: { organizationId: string; currentPlan: string | null }) {
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function checkout(plan: PlanKey) {
    setBusy(plan); setError(""); setNotice("");
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ organizationId, plan, period, method }),
      });
      const data = await response.json();
      if (!response.ok || !data.checkoutUrl) throw new Error(data.error || "Não foi possível iniciar o pagamento.");
      window.location.assign(data.checkoutUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao iniciar pagamento.");
      setBusy("");
    }
  }

  async function redeemCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCodeBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/developer/redeem", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ organizationId, code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Código não aceito.");
      setNotice("Acesso de desenvolvedor ativado. Todos os recursos especiais foram liberados.");
      setCode("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível validar o código.");
    } finally { setCodeBusy(false); }
  }

  return <div className="billing-page">
    <section className="billing-intro"><span className="section-kicker">PLANOS MARKETIA.AI</span><h1>Escolha o ritmo do seu crescimento.</h1><p>Selecione seu plano e período. O acesso é liberado somente após a confirmação do pagamento pelo provedor.</p>
      {currentPlan && <p className="billing-current">Plano atual: <strong>{currentPlan.toUpperCase()}</strong></p>}
    </section>
    <div className="billing-controls">
      <div className="billing-periods" role="group" aria-label="Período de cobrança">
        {(["monthly","quarterly","annual"] as BillingPeriod[]).map((item) => <button key={item} className={period===item?"selected":""} onClick={()=>setPeriod(item)} type="button">{item==="monthly"?"Mensal":item==="quarterly"?"Trimestral · 5% off":"Anual · 20% off"}</button>)}
      </div>
      <div className="billing-methods" role="group" aria-label="Forma de pagamento">
        <label><input type="radio" name="payment" checked={method==="pix"} onChange={()=>setMethod("pix")}/> Pix · renovação manual</label>
        <label><input type="radio" name="payment" checked={method==="card"} onChange={()=>setMethod("card")}/> Cartão · cobrança recorrente</label>
      </div>
    </div>
    <div className="billing-plans">
      <article className="billing-plan free-plan"><span className="section-kicker">FREE</span><div className="billing-price">R$ 0,00<small>/mês</small></div><p className="billing-equivalent">Comece sem cadastrar pagamento</p><ul>{FREE_PLAN.features.map((feature) => <li key={feature}>{feature}</li>)}</ul><span className="free-plan-note">Plano gratuito disponível para todas as contas.</span></article>
      {(Object.keys(PLAN_CATALOG) as PlanKey[]).map((key) => {
        const plan = PLAN_CATALOG[key];
        const price = calculatePriceCents(key, period);
        return <article className={key==="pro"?"billing-plan featured":"billing-plan"} key={key}>
          {key==="pro" && <span className="billing-popular">MAIS ESCOLHIDO</span>}
          <span className="section-kicker">{plan.name.toUpperCase()}</span>
          <div className="billing-price">{formatBRL(price)}<small>/{period==="monthly"?"mês":period==="quarterly"?"trimestre":"ano"}</small></div>
          <p className="billing-equivalent">{period==="monthly"?"Cobrança mensal":`Equivale a ${formatBRL(Math.round(price/(period==="quarterly"?3:12)))}/mês`}</p>
          <ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
          <button className="primary-button billing-buy" disabled={Boolean(busy)} onClick={()=>void checkout(key)}>{busy===key?"Preparando checkout…":"Escolher "+plan.name}</button>
        </article>;
      })}
    </div>
    <section className="developer-redeem">
      <div><span className="section-kicker">ACESSO ESPECIAL</span><h2>Possui um código de desenvolvedor?</h2><p>Códigos individuais, de uso único e com validade limitada. A ativação libera os recursos premium na organização.</p></div>
      <form onSubmit={redeemCode}><input value={code} onChange={(event)=>setCode(event.target.value.toUpperCase())} placeholder="MKT-••••••••••••••••••••••••••••••••••••" autoComplete="off" required/><button type="submit" disabled={codeBusy||!code.trim()}>{codeBusy?"Validando…":"Ativar código"}</button></form>
    </section>
    {error && <p className="form-message error" role="alert">{error}</p>}
    {notice && <p className="success-note" role="status">{notice}</p>}
    <p className="billing-footnote">Pagamentos processados pelo Mercado Pago. Os dados do cartão são tratados diretamente pelo provedor; a MARKETIA.AI não armazena números de cartão ou códigos de segurança.</p>
  </div>;
}
