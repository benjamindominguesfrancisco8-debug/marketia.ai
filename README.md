# MARKETIA.AI

Plataforma web responsiva de inteligência de marketing, construída com Next.js, React, TypeScript e Supabase.

## Estado do projeto

**Fase 2 — Contas, organizações, permissões e diagnóstico inicial.**

Implementado no código:
- Cadastro e login por e-mail e senha.
- Confirmação de e-mail pelo fluxo PKCE do Supabase.
- Sessão em cookies com renovação no servidor.
- Criação do espaço de trabalho com papel inicial de proprietário.
- Diagnóstico inicial do negócio salvo no banco.
- Estrutura inicial de permissões granulares e isolamento por organização via Row Level Security (RLS).
- Registro inicial de eventos de auditoria.

Ainda não implementado: orquestrador de IA, especialistas conectados a modelos, biblioteca de arquivos, memória híbrida, transcrição, cobrança e analytics.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior
- Projeto Supabase

## Configuração do Supabase

1. Crie um projeto Supabase.
2. Abra o SQL Editor do projeto e execute `supabase/migrations/0001_foundation.sql`.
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
