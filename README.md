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
- Seleção inicial de especialistas e integração de servidor com a OpenAI Responses API.
- Verificação de permissão `ai.use` e limite inicial de solicitações no banco.

Ainda não implementado: biblioteca de arquivos, memória híbrida, transcrição, cobrança e analytics. A orquestração atual seleciona especialistas por intenção e executa uma única chamada ao modelo; a execução coordenada em múltiplas etapas ainda será desenvolvida.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior
- Projeto Supabase

## Configuração do Supabase

O banco já está provisionado no projeto conectado. As migrações `0001_foundation.sql` a `0004_ai_core.sql` foram aplicadas e verificadas.

Para configurar outro ambiente:
1. Crie um projeto Supabase.
2. Execute as migrações em ordem.
3. Em Authentication > URL Configuration, configure a URL local `http://localhost:3000` e adicione `http://localhost:3000/auth/callback` às URLs permitidas.
4. Copie a Project URL e a publishable key para o ambiente.

## Configurar a OpenAI

1. Crie uma chave de API na OpenAI Platform.
2. Configure `OPENAI_API_KEY` somente como variável de ambiente do servidor.
3. Configure `OPENAI_MODEL=gpt-6-luna` como modelo inicial.
4. A integração usa a Responses API em `https://api.openai.com/v1/responses`.
5. A API é cobrada separadamente do ChatGPT. Confira os preços e configure limites de gastos no projeto antes de liberar o uso.

Nunca coloque a chave em `NEXT_PUBLIC_*`, no navegador, em mensagens ou no GitHub. Não compartilhe a chave em conversas ou capturas de tela.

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
- As funções privilegiadas usam `SECURITY DEFINER` com `search_path` vazio e verificações internas de identidade/permissão; não remova essas verificações sem redesenhar o fluxo.
- A tabela `ai_rate_limits` não possui política para acesso direto do cliente; o acesso ocorre pela função de limite de uso.
- A criação inicial é realizada por uma função SQL autenticada e transacional.
- Não há cobrança nem execução de campanhas nesta fase.

## Núcleo inicial de IA

A fase inicial da inteligência central inclui:
- Seleção determinística de até três especialistas internos por intenção.
- Contexto empresarial autorizado e histórico recente da conversa.
- Adaptador de provedor configurado somente no servidor, com OpenAI como provedor.
- Persistência de conversas e mensagens com RLS por organização.
- Limite inicial de 12 solicitações por usuário por minuto, validado no banco.
- Respostas que distinguem dados conhecidos de hipóteses e não alegam ações externas não executadas.

### Variáveis de ambiente

Configure `OPENAI_API_KEY` e `OPENAI_MODEL` no ambiente de execução. Não coloque essas credenciais em variáveis `NEXT_PUBLIC_*`, no navegador ou no GitHub.

As rotas `POST /api/ai/chat` e `GET /api/ai/chat` enviam mensagens e consultam o histórico. Sem essas variáveis, a rota retorna um aviso de configuração e não simula uma resposta de IA.
