import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { acceptInvitationAction } from "@/app/team/actions";

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token || token.length !== 64) redirect("/login");
  const user = await getAuthenticatedUser();
  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <Link href="/" className="brand auth-brand"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></Link>
        <div className="auth-heading"><span className="section-kicker">CONVITE DE EQUIPE</span><h1>Você foi convidado<br/><span>para uma organização.</span></h1>
          <p>{user ? `Você está conectado como ${user.email}. Confirme para entrar no espaço de trabalho.` : "Entre com o e-mail que recebeu o convite. Depois, volte a este link para aceitar."}</p>
        </div>
        {user ? <form action={acceptInvitationAction}><input type="hidden" name="token" value={token}/><button className="primary-button" type="submit">Aceitar convite</button></form> : <Link className="primary-button" href="/login">Entrar na MARKETIA.AI</Link>}
        <p className="auth-legal">Convites expiram em 7 dias e só podem ser aceitos pela conta de e-mail destinatária.</p>
      </section>
    </main>
  );
}
