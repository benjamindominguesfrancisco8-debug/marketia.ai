import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createInvitationAction, removeMemberAction, updateMemberRoleAction } from "./actions";

const roleNames: Record<string, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  manager: "Gestor",
  collaborator: "Colaborador",
};

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; updated?: string; removed?: string }>;
}) {
  const user = await requireAuthenticatedUser();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations(id,name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1);

  const membership = memberships?.[0];
  if (!membership) redirect("/onboarding");
  const organization = Array.isArray(membership.organizations)
    ? membership.organizations[0]
    : membership.organizations;
  if (!organization) redirect("/onboarding");
  const canManage = membership.role === "owner" || membership.role === "admin";

  const { data: members } = await supabase
    .from("organization_members")
    .select("user_id,role,created_at")
    .eq("organization_id", organization.id)
    .order("created_at", { ascending: true });
  const ids = (members || []).map((member) => member.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id,full_name,email").in("id", ids)
    : { data: [] };
  const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  const { data: invitations } = canManage
    ? await supabase.from("organization_invitations")
        .select("id,email,role,expires_at,created_at")
        .eq("organization_id", organization.id)
        .is("accepted_at", null)
        .order("created_at", { ascending: false })
    : { data: [] };

  const inviteBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");
  const inviteUrl = params.token
    ? new URL(`/invite?token=${encodeURIComponent(params.token)}`, inviteBaseUrl).toString()
    : null;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/dashboard"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></Link>
        <div className="workspace-label">ESPAÇO DE TRABALHO</div>
        <nav className="navigation" aria-label="Navegação principal">
          <Link className="nav-link" href="/dashboard"><span>⌂</span> Visão geral</Link>
          <Link className="nav-link active" href="/team"><span>♧</span> Equipe e permissões</Link>
        </nav>
        <div className="sidebar-bottom"><div className="plan-card"><div className="plan-topline"><span className="plan-dot"/> CONTA ATIVA</div><p>{organization.name}</p><span className="plan-note">Perfil: {roleNames[membership.role] || membership.role}</span></div></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb"><Link href="/dashboard">Workspace</Link> <span>/</span> <strong>Equipe</strong></div><div className="topbar-right"><span className="status-pill"><i/> Acesso seguro</span><span className="top-avatar">{(user.email[0] || "M").toUpperCase()}</span></div></header>
        <div className="content">
          <div className="section-heading"><div><span className="section-kicker">ORGANIZAÇÃO</span><h1>Equipe e permissões</h1><p className="welcome-description">Gerencie quem pode acessar o espaço de trabalho e o que cada função pode fazer.</p></div></div>
          {params.error && <p className="form-error">Não foi possível concluir a ação. Verifique as permissões, os dados e se a migração 0002/0003 foi executada.</p>}
          {params.updated && <p className="success-note">Permissão atualizada.</p>}
          {params.removed && <p className="success-note">Membro removido da organização.</p>}
          {inviteUrl && <section className="diagnostic-card"><div className="diagnostic-icon">↗</div><div className="diagnostic-copy"><span className="section-kicker">CONVITE CRIADO</span><h2>Compartilhe este link com a pessoa convidada.</h2><p>O link é de uso único, expira em 7 dias e só pode ser aceito por uma conta com o e-mail convidado.</p><p><a href={inviteUrl}>{inviteUrl}</a></p></div></section>}
          <section className="section-block">
            <div className="section-heading"><div><span className="section-kicker">MEMBROS ATUAIS</span><h2>{members?.length || 0} pessoas na equipe</h2></div></div>
            <div className="team-list">
              {(members || []).map((member) => {
                const profile = profileById.get(member.user_id);
                const isSelf = member.user_id === user.id;
                return <article className="team-member" key={member.user_id}>
                  <div className="member-avatar">{(profile?.full_name || profile?.email || "U").slice(0,1).toUpperCase()}</div>
                  <div className="member-identity"><strong>{profile?.full_name || "Membro"}</strong><span>{profile?.email || "E-mail indisponível"}</span></div>
                  <span className="role-pill">{roleNames[member.role] || member.role}</span>
                  {canManage && member.role !== "owner" && !isSelf && <div className="member-controls">
                    <form action={updateMemberRoleAction}><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="memberUserId" value={member.user_id}/><select name="role" defaultValue={member.role} aria-label="Cargo do membro"><option value="admin" disabled={membership.role !== "owner"}>Administrador</option><option value="manager">Gestor</option><option value="collaborator">Colaborador</option></select><button type="submit" className="small-button">Salvar</button></form>
                    <form action={removeMemberAction}><input type="hidden" name="organizationId" value={organization.id}/><input type="hidden" name="memberUserId" value={member.user_id}/><button type="submit" className="text-button">Remover</button></form>
                  </div>}
                </article>;
              })}
            </div>
          </section>
          {canManage && <section className="section-block">
            <div className="section-heading"><div><span className="section-kicker">EXPANDIR A EQUIPE</span><h2>Convidar pessoa</h2></div></div>
            <form action={createInvitationAction} className="invite-form">
              <input type="hidden" name="organizationId" value={organization.id}/>
              <label>E-mail da pessoa<input name="email" type="email" required placeholder="pessoa@empresa.com"/></label>
              <label>Função<select name="role" defaultValue="collaborator"><option value="collaborator">Colaborador</option><option value="manager">Gestor</option>{membership.role === "owner" && <option value="admin">Administrador</option>}</select></label>
              <button type="submit" className="primary-button">Gerar convite</button>
            </form>
            <p className="form-hint">Por enquanto, o convite gera um link para compartilhar. O envio automático por e-mail será conectado quando configurarmos o serviço de mensagens.</p>
            {(invitations || []).length > 0 && <div className="pending-list"><h3>Convites pendentes</h3>{(invitations || []).map((invitation) => <div className="pending-row" key={invitation.id}><span>{invitation.email}</span><span>{roleNames[invitation.role]}</span><span>Expira: {new Date(invitation.expires_at).toLocaleDateString("pt-BR")}</span></div>)}</div>}
          </section>}
          {!canManage && <p className="form-hint">Seu cargo permite consultar a equipe, mas somente Proprietário e Administrador podem gerenciar convites e cargos.</p>}
          <footer className="footer"><Link className="footer-brand" href="/dashboard">MARKETIA<span>.AI</span></Link><span>Permissões verificadas no banco de dados.</span><span>© 2026 MARKETIA.AI</span></footer>
        </div>
      </section>
    </main>
  );
}
