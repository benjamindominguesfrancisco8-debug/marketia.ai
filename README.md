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

O banco já está provisionado no projeto conectado. As migrações `0001_foundation.sql` a `0004_ai_core.sql` foram aplicadas e verificadas.

Para configurar outro ambiente:
1. Crie um projeto Supabase.
2. Execute as migrações em ordem.
3. Em Authentication > URL Configuration, configure a URL local `http://localhost:3000` e adicione `http://localhost:3000/auth/callback` às URLs permitidas.
4. Copie a Project URL e a publishable key para o ambiente.

## Configurar o Google Gemini

1. Crie uma chave de API no Google AI Studio.
2. Configure a chave somente como variável de ambiente do servidor.
3. Use `AI_MODEL=gemini-3.8-flash` e `AI_PROVIDER_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`.
4. Nunca coloque a chave em `NEXT_PUBLIC_*`, no navegador, em mensagens ou no GitHub.

O adaptador usa o endpoint Chat Completions compatível com OpenAI da Gemini Developer API. Confirme disponibilidade, limites e condições atuais no painel do Google AI Studio antes de usar em produção.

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
- Adaptador de provedor configurado somente no servidor, com Gemini como padrão inicial.
- Persistência de conversas e mensagens com RLS por organização.
- Limite inicial de 12 solicitações por usuário por minuto, validado no banco.
- Respostas que distinguem dados conhecidos de hipóteses e não alegam ações externas não executadas.

### Variáveis de ambiente

Configure `AI_PROVIDER_API_KEY`, `AI_MODEL` e, opcionalmente, `AI_PROVIDER_BASE_URL` no ambiente de execução. Não coloque essas credenciais em variáveis `NEXT_PUBLIC_*`, no navegador ou no GitHub.

As rotas `POST /api/ai/chat` e `GET /api/ai/chat` enviam mensagens e consultam o histórico. O provedor externo precisa de uma chave válida para habilitar respostas reais. Sem essas variáveis, a rota retorna um aviso de configuração e não simula uma resposta de IA.

## Cobrança e acesso de desenvolvedor

A área `/plans` oferece os planos Starter, Pro e Business, com períodos mensal, trimestral (5% de desconto) e anual (20% de desconto). O Pix usa checkout de pagamento único e exige renovação manual; o cartão inicia uma assinatura recorrente no Mercado Pago. O acesso só é ativado após notificação de pagamento aprovada e validação da assinatura do webhook.

A área `/developer` é restrita aos endereços listados em `PLATFORM_DEVELOPER_EMAILS`. Ela emite códigos aleatórios, armazenados somente como hash, de uso único e validade de 24 horas. O resgate exige que o usuário seja owner/admin da organização.

Variáveis adicionais: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `PLATFORM_DEVELOPER_EMAILS` e `NEXT_PUBLIC_SITE_URL`. Credenciais privadas são exclusivas do servidor. A chave service-role nunca deve ser exposta ao navegador.
