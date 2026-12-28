# Guia de Publicação Piloto — Manutix

> **Arquitetura:** Supabase (Banco, Auth e Storage) + Render (API Fastify) + GitHub Pages (Frontend Next.js estático).

---

## 1. Supabase (Projeto `sespttjmokajkkdhhbrl`)

Todas as migrações das Fases 0 a 7 já estão aplicadas em `supabase/migrations/`.

1. No painel do Supabase, acesse **Authentication → URL Configuration**:
   - **Site URL:** `https://<seu-usuario>.github.io/manutix/` *(ou seu domínio próprio)*
   - **Redirect URLs:** adicione `https://<seu-usuario>.github.io/manutix/redefinir-senha/`
2. Em **Storage → Buckets**, confirme o bucket privado `manutix-evidencias` (limite de 50 MB por vídeo; fotos comprimidas no cliente para até ~500 KB).
3. Para promover o primeiro **Gestor de Manutenção**, cadastre o usuário via `/autocadastro/` e atribua o perfil `GESTOR` na tabela `public.usuario_perfis_unidade` (ou via SQL Editor no Supabase).

---

## 2. Backend API — Render (`render.yaml`)

O arquivo [render.yaml](render.yaml) define o serviço `manutix-api` como **Blueprint**.

1. Faça push do repositório para o GitHub na branch `main`.
2. No Render, acesse **New → Blueprint**, selecione o repositório e aprove a criação do serviço `manutix-api`.
3. Preencha as variáveis de ambiente marcadas com `sync: false`:
   - `SUPABASE_URL`: `https://sespttjmokajkkdhhbrl.supabase.co`
   - `SUPABASE_ANON_KEY`: chave publishable do Supabase
   - `SUPABASE_SERVICE_ROLE_KEY`: chave `service_role` do Supabase *(nunca expor no frontend)*
   - `CORS_ORIGINS`: origem do frontend (ex.: `https://<seu-usuario>.github.io`)
   - `RESEND_API_KEY` *(opcional)*: chave da API Resend para envio de e-mails
   - `EMAIL_FROM` *(opcional)*: remetente verificado (ex.: `Manutix <noreply@seudominio.com>`)
4. Após o deploy, valide o healthcheck acessando `https://<sua-api>.onrender.com/api/v1/health`.

---

## 3. Frontend Web — GitHub Pages (`.github/workflows/deploy-pages.yml`)

O workflow [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) gera a exportação estática em `apps/web/out` e publica automaticamente a cada push na `main`.

1. No repositório do GitHub, acesse **Settings → Pages** e selecione **Source: GitHub Actions**.
2. Em **Settings → Secrets and variables → Actions → Variables**, cadastre:
   - `NEXT_PUBLIC_SUPABASE_URL`: `https://sespttjmokajkkdhhbrl.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: chave publishable do Supabase
   - `NEXT_PUBLIC_API_URL`: URL da API no Render (ex.: `https://manutix-api.onrender.com`)
   - `NEXT_PUBLIC_BASE_PATH`: `/<nome-do-repo>` (ex.: `/manutix`, ou vazio se usar domínio raiz)
3. O arquivo `apps/web/public/.nojekyll` garante que os assets em `_next/` sejam servidos sem interferência do Jekyll.

---

## 4. Checklist Rápido Pós-Deploy (Go-Live Piloto)

- [ ] `GET /api/v1/health` no Render retorna `200 OK` com `status: "ok"`.
- [ ] Login e autocadastro (`SN` de 7 dígitos) funcionam na URL do GitHub Pages.
- [ ] Solicitante abre demanda com foto e visualiza em `/solicitacoes/`.
- [ ] Gestor realiza triagem em `/gestao/solicitacoes/`.
- [ ] Técnico assume/executa em `/manutencao/` e conclui com diagnóstico + materiais.
- [ ] Gestor visualiza os 11 KPIs em `/gestao/dashboard/` e exporta CSV em `/gestao/relatorios/`.
