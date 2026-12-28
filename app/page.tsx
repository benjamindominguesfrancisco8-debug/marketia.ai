const specialists = [
  { number: "01", name: "Estratégia", detail: "Direção e planejamento de marketing", icon: "✳" },
  { number: "02", name: "Conteúdo", detail: "Ideias, textos, roteiros e campanhas", icon: "✎" },
  { number: "03", name: "Marca", detail: "Posicionamento e identidade", icon: "◈" },
  { number: "04", name: "Vendas", detail: "Jornadas e oportunidades comerciais", icon: "↗" },
  { number: "05", name: "Dados", detail: "Indicadores e análise de resultados", icon: "▥" },
  { number: "06", name: "Pesquisa", detail: "Mercado, público e concorrência", icon: "⌕" }
];

const quickActions = [
  { title: "Planejar meu marketing", description: "Organize prioridades e próximos passos.", icon: "✳" },
  { title: "Criar conteúdo", description: "Desenvolva ideias, textos e roteiros.", icon: "✎" },
  { title: "Analisar resultados", description: "Entenda seus números e oportunidades.", icon: "▥" }
];

export default function Home() {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="MARKETIA.AI início">
          <span className="brand-symbol">M<span>.</span></span>
          <span className="brand-name">MARKETIA<span>.AI</span></span>
        </a>

        <div className="workspace-label">ESPAÇO DE TRABALHO</div>
        <nav className="navigation" aria-label="Navegação principal">
          <a className="nav-link active" href="#inicio"><span>⌂</span> Visão geral</a>
          <a className="nav-link" href="#assistentes"><span>✳</span> Assistentes IA</a>
          <a className="nav-link" href="#biblioteca"><span>▤</span> Biblioteca</a>
          <a className="nav-link" href="#planejamento"><span>▦</span> Planejamento</a>
          <a className="nav-link" href="#dados"><span>▥</span> Análises</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-topline"><span className="plan-dot" /> AMBIENTE DE DEMONSTRAÇÃO</div>
            <p>Seu espaço de marketing começa aqui.</p>
            <span className="plan-note">Configuração inicial</span>
          </div>
          <a className="profile-link" href="#perfil">
            <span className="avatar">M</span>
            <span className="profile-copy"><strong>Minha conta</strong><small>Espaço de trabalho</small></span>
            <span className="profile-more">···</span>
          </a>
        </div>
      </aside>

      <section className="main-area" id="inicio">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> <strong>Visão geral</strong></div>
          <div className="topbar-right">
            <span className="status-pill"><i /> Plataforma em construção</span>
            <button className="icon-button" aria-label="Notificações">♧</button>
            <span className="top-avatar">M</span>
          </div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> SUA CENTRAL DE MARKETING</div>
              <h1>Marketing com direção.<br /><span>Inteligência para crescer.</span></h1>
              <p className="welcome-description">Uma equipe de especialistas em IA, coordenada por uma inteligência central, para ajudar seu negócio a avançar.</p>
            </div>
            <div className="welcome-orbit" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit-core"><span>M</span><i>✳</i></div>
              <b className="orbit-point point-one" />
              <b className="orbit-point point-two" />
              <b className="orbit-point point-three" />
            </div>
          </section>

          <section className="diagnostic-card" id="planejamento">
            <div className="diagnostic-icon">✳</div>
            <div className="diagnostic-copy">
              <span className="section-kicker">PRIMEIRO PASSO</span>
              <h2>Vamos entender o seu negócio?</h2>
              <p>Conte à MARKETIA.AI sobre sua empresa, seus objetivos e seus desafios. A partir disso, a inteligência central poderá estruturar um plano de ação.</p>
            </div>
            <a className="primary-button" href="mailto:contato@marketia.ai?subject=Quero%20iniciar%20o%20diagn%C3%B3stico">Conhecer o diagnóstico <span>↗</span></a>
          </section>

          <section className="section-block">
            <div className="section-heading">
              <div><span className="section-kicker">PONTO DE PARTIDA</span><h2>O que você deseja desenvolver?</h2></div>
              <span className="subtle-label">AMBIENTE DE DEMONSTRAÇÃO</span>
            </div>
            <div className="action-grid">
              {quickActions.map((action) => (
                <article className="action-card" key={action.title}>
                  <span className="action-icon">{action.icon}</span>
                  <h3>{action.title}</h3>
                  <p>{action.description}</p>
                  <span className="card-arrow">↗</span>
                </article>
              ))}
            </div>
          </section>

          <section className="section-block specialists-section" id="assistentes">
            <div className="section-heading">
              <div><span className="section-kicker">INTELIGÊNCIA COORDENADA</span><h2>Especialistas que trabalham em conjunto</h2></div>
              <span className="specialist-count">06 ÁREAS DE ATUAÇÃO</span>
            </div>
            <div className="specialist-grid">
              {specialists.map((specialist) => (
                <article className="specialist-card" key={specialist.number}>
                  <span className="specialist-icon">{specialist.icon}</span>
                  <div><h3>{specialist.name}</h3><p>{specialist.detail}</p></div>
                  <span className="specialist-number">{specialist.number}</span>
                </article>
              ))}
            </div>
          </section>

          <footer className="footer">
            <a className="footer-brand" href="#inicio">MARKETIA<span>.AI</span></a>
            <span>Uma inteligência central. Múltiplas especialidades.</span>
            <span>© 2026 MARKETIA.AI</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
