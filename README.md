# MARKETIA.AI

Plataforma web responsiva de inteligência de marketing, construída com Next.js, React, TypeScript e Supabase.

## Estado do projeto

**Fase 4 — Contas, equipes e primeira interface da inteligência central.**

Implementado no código:
- Cadastro e login por e-mail e senha.
- Confirmação de e-mail pelo fluxo PKCE do Supabase.
- Sessão em cookies com renovação no servidor.
- Criação do espaço de trabalho com papel inicial de proprietário.
- Diagnóstico inicial do negócio salvo no banco.
- Estrutura inicial de permissões granulares e isolamento por organização via Row Level Security (RLS).
- Registro inicial de eventos de auditoria.
- Chat da inteligência central com histórico persistido por organização.
- Seleção inicial de especialistas e integração de servidor com API compatível com Chat Completions.
- Verificação de permissão `ai.use` e limite inicial de solicitações no banco.

Ainda não implementado: biblioteca de arquivos, memória híbrida, transcrição, cobrança e analytics. A orquestração atual seleciona especialistas por intenção e executa uma única chamada ao modelo; a execução coordenada em múltiplas etapas ainda será desenvolvida.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior
- Projeto Supabase

## Configuração do Supabase

1. Crie um projeto Supabase.
2. Abra o SQL Editor do projeto e execute, nesta ordem, `0001_foundation.sql`, `0002_team_management.sql`, `0003_team_directory.sql` e `0004_ai_core.sql`.
3. Em Authentication > URL Configuration, configure a URL local `http://localhost:3000` e adicione `http://localhost:3000/auth/callback` às URLs permitidas.
4. Em Project Settings > API, copie a Project URL e a publishable key.
5. Copie `.env.example` para `.env.local` e preencha as duas variáveis.

## Executar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Verificações

```bash
npm run typecheck
npm run build
```

## Segurança

- Nunca versionar arquivos `.env`, tokens, senhas ou chaves privadas.
- O navegador recebe apenas a publishable key; não use secret/service-role keys no cliente.
- Dados de cada organização são protegidos por RLS.
- A criação inicial é realizada por uma função SQL autenticada e transacional.
- Não há cobrança nem execução de campanhas nesta fase.

## Núcleo inicial de IA

A fase inicial da inteligência central inclui:
- Seleção determinística de até três especialistas internos por intenção.
- Contexto empresarial autorizado e histórico recente da conversa.
- Camada de provedor compatível com Chat Completions, configurada somente no servidor.
- Persistência de conversas e mensagens com RLS por organização.
- Limite inicial de 12 solicitações por usuário por minuto, validado no banco.
- Respostas que distinguem dados conhecidos de hipóteses e não alegam ações externas não executadas.

### Variáveis adicionais do servidor

Configure `AI_PROVIDER_API_KEY`, `AI_MODEL` e, opcionalmente, `AI_PROVIDER_BASE_URL` no ambiente de execução. Não coloque essas credenciais em variáveis `NEXT_PUBLIC_*`, no navegador ou no GitHub.

As rotas `POST /api/ai/chat` e `GET /api/ai/chat` enviam mensagens e consultam o histórico. O provedor externo ainda precisa ser configurado para habilitar respostas reais. Sem essas variáveis, a rota retorna um aviso de configuração e não simula uma resposta de IA.

As migrações devem ser aplicadas na ordem indicada acima antes de usar autenticação, equipes e histórico de IA.
