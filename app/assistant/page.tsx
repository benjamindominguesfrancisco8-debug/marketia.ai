import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import AssistantChat from "./assistant-chat";

export default async function AssistantPage() {
  const user = await requireAuthenticatedUser();
  const supabase = await createClient();
  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id,role,organizations(id,name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  const membership = memberships?.[0];
  if (!membership) redirect("/onboarding");
  const organization = Array.isArray(membership.organizations)
    ? membership.organizations[0]
    : membership.organizations;
  if (!organization) redirect("/onboarding");

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/dashboard"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></Link>
        <div className="workspace-label">ESPAÇO DE TRABALHO</div>
        <nav className="navigation" aria-label="Navegação principal">
          <Link className="nav-link" href="/dashboard"><span>⌂</span> Visão geral</Link>
          <Link className="nav-link active" href="/assistant"><span>✳</span> Inteligência central</Link>
          <Link className="nav-link" href="/plans"><span>◇</span> Planos e cobrança</Link>
          <Link className="nav-link" href="/team"><span>♧</span> Equipe e permissões</Link>
        </nav>
        <div className="sidebar-bottom"><div className="plan-card"><div className="plan-topline"><span className="plan-dot"/> CONTA ATIVA</div><p>{organization.name}</p><span className="plan-note">Perfil: {membership.role}</span></div></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/dashboard">Workspace</Link> <span>/</span> <strong>Inteligência central</strong></div><div className="topbar-right"><span className="status-pill"><i/> Ambiente seguro</span><span className="top-avatar">{(user.email[0] || "M").toUpperCase()}</span></div></header>
        <div className="content">
          <div className="section-heading"><div><span className="section-kicker">MARKETIA INTELLIGENCE</span><h1>Central de inteligência</h1><p className="welcome-description">Converse com a inteligência central. Ela coordena especialistas de marketing conforme a tarefa e usa o contexto autorizado do seu negócio.</p></div></div>
          <AssistantChat organizationId={organization.id} />
          <footer className="footer"><Link className="footer-brand" href="/dashboard">MARKETIA<span>.AI</span></Link><span>Uma inteligência central. Múltiplas especialidades.</span><span>© 2026 MARKETIA.AI</span></footer>
        </div>
      </section>
    </main>
  );
}
