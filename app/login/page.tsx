import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { getAuthenticatedUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const user = await getAuthenticatedUser();
  if (user) redirect("/dashboard");

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <Link href="/" className="brand auth-brand">
          <span className="brand-symbol">M<span>.</span></span>
          <span className="brand-name">MARKETIA<span>.AI</span></span>
        </Link>
        <div className="auth-heading">
          <span className="section-kicker">SUA CENTRAL DE MARKETING</span>
          <h1>Entre para<br /><span>fazer acontecer.</span></h1>
          <p>Acesse seu espaço de trabalho ou crie uma conta para começar o diagnóstico do seu negócio.</p>
        </div>
        <AuthForm />
        <p className="auth-legal">Ao continuar, você concorda em usar a plataforma de forma responsável e de acordo com seus termos.</p>
      </section>
      <aside className="auth-aside">
        <div className="auth-glow" />
        <div className="auth-aside-content">
          <span className="eyebrow"><span className="eyebrow-line" /> INTELIGÊNCIA COORDENADA</span>
          <h2>Uma inteligência central.<br /><span>Múltiplas especialidades.</span></h2>
          <p>Estratégia, conteúdo, marca, vendas e análise trabalhando em conjunto para dar direção ao marketing.</p>
          <div className="auth-specialties">
            {["Estratégia","Conteúdo","Marca","Vendas","Dados","Pesquisa"].map((item) => <span key={item}>{item}</span>)}
          </div>
        </div>
        <span className="auth-aside-footer">MARKETIA.AI · INTELIGÊNCIA PARA CRESCER</span>
      </aside>
    </main>
  );
}
