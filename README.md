# MARKETIA.AI

Plataforma web responsiva de inteligência de marketing, construída com Next.js, React e TypeScript.

## Estado do projeto

**Fase 1 — Fundação e protótipo visual.**

O repositório contém a estrutura inicial da aplicação e uma primeira proposta de painel. A interface ainda é um protótipo: autenticação, banco de dados, IA, biblioteca, cobrança e transcrição não estão implementados nesta etapa.

## Requisitos

- Node.js 22 ou superior
- npm 10 ou superior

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

## Diretrizes de arquitetura

A aplicação será evoluída como um monólito modular. Os módulos previstos incluem contas e organizações, equipes e permissões, biblioteca, memória híbrida, orquestrador de IA e especialistas, transcrição, planos e cobrança, analytics e auditoria.

## Segurança

- Nunca versionar arquivos `.env`, tokens, senhas ou chaves privadas.
- Segredos devem ser configurados no ambiente de implantação.
- Dados de cada organização deverão ser isolados e autorizados no servidor.
- Ações sensíveis exigirão autorização e confirmação adequadas.
