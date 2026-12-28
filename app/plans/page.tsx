import { redirect } from "next/navigation";
import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import BillingClient from "@/components/billing-client";

export default async function PlansPage() {
  const user = await requireAuthenticatedUser();
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("organization_members")
    .select("organization_id,role,organizations(name)")
    .eq("user_id", user.id).order("created_at", { ascending: true }).limit(1);
  const membership = memberships?.[0];
  if (!membership) redirect("/onboarding");
  const { data: subscription } = await supabase.from("billing_subscriptions")
    .select("plan_key,status,current_period_end").eq("organization_id", membership.organization_id).maybeSingle();
  return <main className="app-shell">
    <aside className="sidebar">
      <Link className="brand" href="/dashboard"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></Link>
      <div className="workspace-label">ESPAÇO DE TRABALHO</div>
      <nav className="navigation"><Link className="nav-link" href="/dashboard">⌂ Visão geral</Link><Link className="nav-link" href="/assistant">✳ Inteligência central</Link><Link className="nav-link active" href="/plans">◇ Planos e cobrança</Link><Link className="nav-link" href="/team">♧ Equipe</Link></nav>
    </aside>
    <section className="main-area"><header className="topbar"><div className="breadcrumb"><Link href="/dashboard">Workspace</Link> <span>/</span> <strong>Planos e cobrança</strong></div><span className="status-pill"><i/> Conta conectada</span></header>
      <div className="content"><BillingClient organizationId={membership.organization_id} currentPlan={subscription?.plan_key || "free"}/></div>
    </section>
  </main>;
}
