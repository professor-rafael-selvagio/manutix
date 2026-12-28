# Manutix — Gestão Inteligente de Manutenção

> **Identifique. Registre. Resolva.**

Plataforma mobile-first para abertura, triagem, execução técnica, rastreabilidade e indicadores gerenciais de solicitações de manutenção predial e de equipamentos.

## Arquitetura do MVP (Fases 0 a 7 Concluídas)

- **Frontend (`apps/web`)**: Next.js 15 (`output: 'export'`), React 19, Tailwind CSS, PWA-ready para **GitHub Pages**.
- **Backend (`apps/api`)**: Fastify 5, TypeScript, Zod, Swagger (`/docs`), pronto para **Render** via [render.yaml](render.yaml).
- **Shared (`packages/shared`)**: Schemas Zod, máquina de estados (`ALLOWED_TRANSITIONS`), motor de 11 KPIs e exportador CSV UTF-8 BOM.
- **Banco, Auth e Storage (`supabase/migrations`)**: PostgreSQL + RLS multiunidade + Auth + Storage privado (`manutix-evidencias`).

## Comandos Locais

```bash
pnpm install
pnpm build       # Compila @manutix/shared, @manutix/api e exporta @manutix/web
pnpm typecheck   # Verificação de tipos em todo o monorepo
pnpm test        # Suítes unitárias, integração e E2E (Vitest)
pnpm dev:api     # Sobe a API Fastify localmente
pnpm dev:web     # Sobe o frontend Next.js localmente
```

## Publicação e Operação

Consulte o guia completo em [DEPLOY.md](DEPLOY.md) e o plano técnico de referência em [PLANO_DE_EXECUCAO.md](PLANO_DE_EXECUCAO.md).
