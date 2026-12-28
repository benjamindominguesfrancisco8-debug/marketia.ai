import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import DeveloperConsole from "@/components/developer-console";

export default async function DeveloperPage() {
  const user = await requireAuthenticatedUser();
  const allowlist = (process.env.PLATFORM_DEVELOPER_EMAILS || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  if (!user.email || !allowlist.includes(user.email.toLowerCase())) redirect("/dashboard");
  return <main className="app-shell"><aside className="sidebar">
    <Link className="brand" href="/dashboard"><span className="brand-symbol">M<span>.</span></span><span className="brand-name">MARKETIA<span>.AI</span></span></Link>
    <div className="workspace-label">ÁREA RESTRITA</div><nav className="navigation"><Link className="nav-link" href="/dashboard">⌂ Visão geral</Link><Link className="nav-link active" href="/developer">⚙ Desenvolvedor</Link></nav>
  </aside><section className="main-area"><header className="topbar"><div className="breadcrumb"><Link href="/dashboard">Workspace</Link> <span>/</span> <strong>Desenvolvedor</strong></div><span className="status-pill"><i/> Acesso restrito</span></header><div className="content"><DeveloperConsole/></div></section></main>;
}
