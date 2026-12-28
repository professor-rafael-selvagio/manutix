# Manutix — Planejamento Técnico, Funcional e Plano de Execução

**Manutix — Gestão inteligente de manutenção.**
*Slogan:* **Identifique. Registre. Resolva.**

| Metadado | Valor |
| :--- | :--- |
| **Versão do Documento** | `1.1.0` |
| **Status** | Planejamento Consolidado e Aprovado — Pronto para Iniciar Fase 0 |
| **Papéis Responsáveis** | Arquitetura de Software Sênior, Product Ownership e Tech Lead |
| **Diretório do Projeto** | `/Users/rafael.selvagio/Projetos/Rascunho/manutix` |
| **Stack Definitiva** | Next.js (Static Export PWA) + API Backend Node.js/TypeScript + Supabase (PostgreSQL, Auth, Storage) |
| **Infraestrutura** | GitHub Pages (Frontend) + Render (Backend) + Supabase (Banco, Auth e Storage) |
| **Escopo** | Planejamento Técnico, Funcional e Roteiro de Execução (MVP -> V2 -> V3+) |

---

## 1. Resumo Executivo do Manutix

### Problema de Negócio
Em empresas, instituições de ensino, hospitais, condomínios corporativos e órgãos públicos, as solicitações de manutenção predial e de equipamentos ocorrem frequentemente por canais informais — mensagens de WhatsApp, ligações telefônicas, abordagens em corredores ou planilhas isoladas. Essa descentralização provoca perda de demandas, ausência de evidências visuais (fotos/vídeos), falta de priorização técnica, retrabalho por deslocamentos sem contexto, desconhecimento de gargalos operacionais e total falta de transparência para o colaborador que reportou o problema.

### Solução Proposta
O **Manutix** é uma plataforma web moderna, responsiva e **Mobile-First (PWA)** que centraliza todo o ciclo de vida das solicitações de manutenção — desde a identificação em campo pelo colaborador (com captura direta de fotos e vídeos pelo celular) até a triagem, atribuição, diagnóstico técnico, apontamento de materiais, comprovação visual da execução e análise gerencial por indicadores.

### Proposta de Valor por Perfil
- **Para o Solicitante:** auto-cadastro simples com e-mail corporativo e número funcional (`SN` de 7 dígitos), abertura de chamado em menos de 30 segundos pelo celular, acompanhamento transparente de cada etapa e possibilidade de reabrir solicitações concluídas caso o problema persista.
- **Para a Equipe de Manutenção:** fila organizada de trabalho em campo (podendo assumir demandas disponíveis ou receber atribuições diretas), contexto visual completo antes do deslocamento e registro padronizado de diagnóstico, materiais e evidências pós-serviço.
- **Para o Gestor de Manutenção:** controle centralizado de prioridades, distribuição equilibrada entre técnicos, rastreabilidade auditável imutável, detecção de demandas recorrentes e tomada de decisão baseada em métricas objetivas (TMA, TMR, gargalos de suprimentos e produtividade).

### Estratégia de Entrega
Desenvolvimento iterativo orientado a um **MVP enxuto, seguro e 100% operacional**, estruturado desde a modelagem inicial para suportar **múltiplas unidades/filiais**, operando com custo inicial mínimo na topologia **GitHub Pages + Render + Supabase** e roadmap claro de evolução para a Versão 2 e versões futuras.

---

## 2. Visão do Produto e Identidade Visual

### Declaração de Visão
Tornar o reporte e a resolução de problemas de infraestrutura tão simples quanto enviar uma mensagem com foto, mas com a governança, rastreabilidade e inteligência operacional de um sistema corporativo de gestão de serviços.

### Pilares do Produto
1. **Simplicidade na ponta (Solicitante):** zero curva de aprendizado; fluxo guiado focado em evidência visual, localização exata e descrição objetiva.
2. **Eficiência em campo (Equipe de Manutenção):** interface otimizada para uso com uma mão no smartphone, botões claros de mudança de status e apontamento rápido.
3. **Governança e Dados no centro (Gestor):** trilha de auditoria completa, triagem ágil e indicadores confiáveis para eliminar falhas recorrentes.

### Direção Visual e Sistema de Design
A identidade do **Manutix** deve transmitir **tecnologia, organização, agilidade, confiabilidade e facilidade de utilização**, evitando poluição visual e priorizando legibilidade tanto em desktops administrativos quanto em smartphones sob iluminação externa.

#### Paleta de Cores e Tokens Semânticos
- **Primária Institucional:** `Slate Navy` (`#0F172A`) para cabeçalhos e navegação administrativa; `Action Blue` (`#2563EB`) para ações principais, links ativos e estados de foco.
- **Destaque Operacional:** `Industrial Amber` (`#D97706` / `#F59E0B`) aplicado pontualmente em elementos da marca e alertas de atenção.
- **Superfícies Limpas:** Fundo principal `#F8FAFC`, cards `#FFFFFF`, bordas sutis `#E2E8F0` e texto principal `#0F172A`.
- **Cores Semânticas de Status (contraste WCAG AA >= 4.5:1):**
  - `Aberta`: Azul Info (`#0284C7`)
  - `Em análise` / `Aguardando atendimento`: Índigo (`#4F46E5`)
  - `Em execução`: Âmbar (`#D97706`)
  - `Aguardando material`: Laranja (`#EA580C`)
  - `Concluída`: Verde Esmeralda (`#059669`)
  - `Cancelada`: Cinza Neutro (`#64748B`)
  - `Reaberta`: Vermelho Alerta (`#DC2626`)
- **Cores de Prioridade:** Baixa (`#64748B`), Média (`#0284C7`), Alta (`#EA580C`), Urgente/Crítica (`#DC2626` acompanhado obrigatoriamente de ícone de alerta para acessibilidade daltônica).

#### Tipografia e Diretrizes Mobile-First
- **Tipografia:** `Inter` ou `Plus Jakarta Sans` para textos e formulários (Next.js + Tailwind CSS + `shadcn/ui`); `JetBrains Mono` para códigos de protocolo (`MNX-2026-000142`), `SN` (7 dígitos), contadores de tempo e tabelas numéricas.
- **Regra dos 30 Segundos:** fluxo de abertura direto em `Evidência (Câmera/Galeria) -> Localização -> Descrição -> Enviar`.
- **Ergonomia Touch:** áreas de toque mínimas de `48x48px`, ações primárias posicionadas na zona do polegar (barra inferior fixa no mobile) e feedback visual imediato de upload (miniatura instantânea, compressão automática no cliente e barra de progresso).

---

## 3. Público-Alvo, Perfis de Usuário e Matriz de Permissões (RBAC)

### Público-Alvo
Instituições de ensino (escolas, faculdades), clínicas e hospitais, indústrias leves, redes de varejo, escritórios corporativos, condomínios empresariais e órgãos públicos que operam com equipes próprias ou terceirizadas de manutenção.

### Perfis de Usuário (Obrigatórios no MVP)
1. **Solicitante:** qualquer colaborador da instituição. Acessa via auto-cadastro (informando Nome, E-mail corporativo e `SN` — Número Funcional de 7 dígitos) ou cadastro administrativo, com uso majoritário pelo smartphone no momento em que identifica o problema.
2. **Equipe de Manutenção (Técnico):** eletricistas, encanadores, técnicos de climatização e manutenção predial. Uso diário e intenso em deslocamento pelo celular, com autonomia para assumir chamados da fila da Unidade ou atender demandas atribuídas pelo Gestor.
3. **Gestor de Manutenção:** coordenador de facilities/infraestrutura ou supervisor. Uso híbrido (desktop para triagem em lote, cadastros e indicadores; mobile para supervisão rápida).

> [!NOTE]
> **Extensibilidade de Perfis:** A modelagem RBAC separa `Perfis` e `Permissões` vinculados por `Unidade`. Embora o MVP opere com os 3 perfis funcionais exigidos, a estrutura já permite desdobrar futuramente um perfil `ADMIN_SISTEMA` (global) distinto de `GESTOR_UNIDADE` (restrito a uma filial) sem refatoração de banco.

### Matriz RBAC Completa (Controle de Acesso por Perfil)

| Funcionalidade / Recurso | Solicitante | Equipe de Manutenção | Gestor de Manutenção |
| :--- | :---: | :---: | :---: |
| Auto-cadastro com Nome, E-mail corporativo e SN (7 dígitos) | Sim (recebe perfil Solicitante) | — | — |
| Registrar nova solicitação (até 5 fotos, 1 vídeo 30s/50MB, local, descrição) | Sim | Sim | Sim |
| Consultar solicitações | Apenas as próprias | Atribuídas a si + Fila da Unidade | Todas da(s) sua(s) Unidade(s) |
| Visualizar alerta de chamados já abertos no mesmo Local | Sim (aviso não-sensível) | Sim | Sim |
| Visualizar anexos de abertura e resolução | Apenas próprias | Sim (da Unidade) | Sim |
| Adicionar comentário público | Apenas próprias | Sim (em atendimentos da Unidade) | Sim |
| Adicionar observação/comentário interno | Não | Sim | Sim |
| Assumir solicitação disponível da fila da Unidade | Não | Sim (habilitado por padrão) | Sim |
| Definir prioridade e classificar categoria | Sugere na abertura | Ajusta categoria se necessário | Sim (Controle total) |
| Atribuir / Reatribuir responsável técnico | Não | Não (exceto assumir da fila) | Sim |
| Atualizar status operacional (`EM_EXECUCAO`, `AGUARDANDO_MATERIAL`, `CONCLUIDA`) | Não | Sim (nos seus chamados) | Sim |
| Registrar diagnóstico, solução, materiais (livre + autocomplete) e fotos do serviço | Não | Sim | Sim |
| Cancelar solicitação | Apenas se `ABERTA` e própria | Não | Sim (qualquer status ativo) |
| Reabrir solicitação | **Sim (próprias `CONCLUIDA`, sem prazo, com justificativa)** | Não | **Sim (qualquer `CONCLUIDA` ou `CANCELADA` da Unidade, sem prazo, com justificativa)** |
| Gerenciar Unidades, Setores, Locais, Categorias, Prioridades e Usuários | Não | Não | Sim |
| Acessar Dashboard Gerencial, KPIs e Exportar Relatórios | Não | Não (vê apenas resumo próprio) | Sim |

---

## 4. Requisitos Funcionais e Decisões Consolidadas

Classificação adotada:
- **[MVP — Obrigatório]:** indispensável para o lançamento operacional seguro da primeira versão.
- **[V2 — Complementar]:** agrega automação e conveniência após validação do MVP.
- **[V3+ — Futuro]:** expansão avançada de ativos, estoque, preventiva e IA.

### Catálogo de Requisitos Funcionais

| Código | Módulo | Requisito Funcional | Perfil Principal | Classificação |
| :--- | :--- | :--- | :--- | :---: |
| `RF-01` | Autenticação | Login via e-mail corporativo e senha via Supabase Auth | Todos | **MVP — Obrigatório** |
| `RF-01A` | Autenticação | Auto-cadastro com **Nome completo**, **E-mail corporativo** (domínio autorizado), **SN (Número Funcional único de 7 dígitos numéricos)** e senha | Solicitante | **MVP — Obrigatório** |
| `RF-02` | Autenticação | Recuperação e redefinição de senha via token/link enviado por e-mail | Todos | **MVP — Obrigatório** |
| `RF-03` | Autenticação | Controle de acesso RBAC validado por perfil e escopo de Unidade na API (Render) e RLS (Supabase) | Sistema | **MVP — Obrigatório** |
| `RF-04` | Autenticação | Login único corporativo (SSO Google / Microsoft Entra ID) | Todos | **V2 — Complementar** |
| `RF-05` | Cadastros | CRUD de Unidades (filiais/campi) com configurações operacionais | Gestor | **MVP — Obrigatório** |
| `RF-06` | Cadastros | CRUD de Setores vinculados a uma Unidade | Gestor | **MVP — Obrigatório** |
| `RF-07` | Cadastros | CRUD de Locais vinculados a Setor e Unidade (bloco, andar, referência) | Gestor | **MVP — Obrigatório** |
| `RF-08` | Cadastros | CRUD de Categorias de Manutenção (Elétrica, Hidráulica, HVAC, etc.) | Gestor | **MVP — Obrigatório** |
| `RF-09` | Cadastros | Gestão de Prioridades com peso de ordenação, cor e SLA de referência | Gestor | **MVP — Obrigatório** |
| `RF-10` | Cadastros | CRUD de Usuários (incluindo `SN`), ativação/inativação lógica e vínculo Perfil/Unidade | Gestor | **MVP — Obrigatório** |
| `RF-11` | Cadastros | Geração e impressão de etiquetas QR Code para abertura rápida por Local | Gestor | **V2 — Complementar** |
| `RF-12` | Solicitante | Registro de solicitação com geração automática de protocolo `MNX-AAAA-NNNNNN` | Solicitante | **MVP — Obrigatório** |
| `RF-13` | Solicitante | Captura direta pela câmera do celular (até **5 fotos** e **1 vídeo curto de até 30s**) | Solicitante | **MVP — Obrigatório** |
| `RF-14` | Solicitante | Upload da galeria com pré-visualização, compressão de fotos (~500 KB / máx. 1920px) e validação de vídeo (`<= 30s`, teto cliente `48 MB` / limite `50 MB`) | Solicitante | **MVP — Obrigatório** |
| `RF-15` | Solicitante | Seleção cascata Unidade -> Setor -> Local + complemento + categoria sugerida | Solicitante | **MVP — Obrigatório** |
| `RF-16` | Solicitante | Aviso não-sensível ao selecionar um Local que já possua chamados abertos | Solicitante | **MVP — Obrigatório** |
| `RF-17` | Solicitante | Listagem "Minhas Solicitações" com busca e filtro por status | Solicitante | **MVP — Obrigatório** |
| `RF-18` | Solicitante | Visualização de detalhes, linha do tempo, comentários públicos e resolução | Solicitante | **MVP — Obrigatório** |
| `RF-19` | Solicitante | Avaliação de satisfação (1 a 5 estrelas) após conclusão do serviço | Solicitante | **V2 — Complementar** |
| `RF-20` | Gestão | Central de Solicitações com busca textual e filtros combinados | Gestor | **MVP — Obrigatório** |
| `RF-21` | Gestão | Triagem: classificar/corrigir categoria e definir prioridade | Gestor | **MVP — Obrigatório** |
| `RF-22` | Gestão | Distribuir, atribuir e reatribuir demandas entre técnicos da Unidade | Gestor | **MVP — Obrigatório** |
| `RF-23` | Gestão | Cancelar solicitação com motivo obrigatório (ex.: duplicada/improcedente) | Gestor | **MVP — Obrigatório** |
| `RF-24` | Gestão / Solicitante | **Reabrir solicitação sem limite de prazo** mediante justificativa obrigatória (Gestor: `CONCLUIDA` ou `CANCELADA`; Solicitante: próprias `CONCLUIDA`) | Gestor / Solicitante | **MVP — Obrigatório** |
| `RF-25` | Gestão | Destaque visual de demandas pendentes sem triagem e atrasadas no SLA | Gestor | **MVP — Obrigatório** |
| `RF-26` | Manutenção | Visualizar demandas recebidas (atribuídas e fila disponível da Unidade) | Manutenção | **MVP — Obrigatório** |
| `RF-27` | Manutenção | Consultar fotos (com zoom), vídeos em streaming e descrição completa | Manutenção | **MVP — Obrigatório** |
| `RF-28` | Manutenção | **Assumir solicitação** disponível na fila da Unidade (modelo híbrido com atribuição do Gestor) | Manutenção | **MVP — Obrigatório** |
| `RF-29` | Manutenção | Atualizar status operacional (`EM_EXECUCAO`, `AGUARDANDO_MATERIAL`, `CONCLUIDA`) | Manutenção | **MVP — Obrigatório** |
| `RF-30` | Manutenção | Registrar diagnóstico técnico, causa identificada e solução aplicada | Manutenção | **MVP — Obrigatório** |
| `RF-31` | Manutenção | Adicionar comentários públicos (solicitante) e notas internas (equipe) | Manutenção | **MVP — Obrigatório** |
| `RF-32` | Manutenção | Anexar evidências do serviço executado (até **5 fotos ~500 KB** e **1 vídeo <= 30s / 50 MB**) | Manutenção | **MVP — Obrigatório** |
| `RF-33` | Manutenção | Registrar materiais utilizados com **entrada livre + autocomplete** (descrição, quantidade, unidade) | Manutenção | **MVP — Obrigatório** |
| `RF-34` | Manutenção | Consultar histórico de atendimentos próprios e ocorrências anteriores do Local | Manutenção | **MVP — Obrigatório** |
| `RF-35` | Auditoria | Histórico imutável de alterações de status, prioridade e responsável | Sistema | **MVP — Obrigatório** |
| `RF-36` | Notificações | Notificações In-App (central com badge) e E-mail transacional por evento | Todos | **MVP — Obrigatório** |
| `RF-37` | Notificações | Web Push Notifications via Service Worker no celular | Todos | **V2 — Complementar** |
| `RF-38` | Indicadores | Dashboard Gerencial com os 11 indicadores e detector de recorrência | Gestor | **MVP — Obrigatório** |
| `RF-39` | Relatórios | Exportação de relatórios filtrados em CSV | Gestor | **MVP — Obrigatório** |
| `RF-40` | Relatórios | Exportação de relatórios executivos formatados em PDF | Gestor | **V2 — Complementar** |
| `RF-41` | Expansão | Manutenção preventiva programada, gestão de ativos e estoque integrado | Gestor | **V3+ — Futuro** |

### Matriz de Decisões Consolidadas (`D1` a `D8`)

> [!IMPORTANT]
> Todas as decisões estratégicas de negócio e arquitetura foram **validadas e aprovadas**. Esta matriz é a referência vinculante para o desenvolvimento da Fase 0 à Fase 7.

| # | Ponto de Decisão | Definição Aprovada para o MVP |
| :-: | :--- | :--- |
| **D1** | **Onboarding de Solicitantes** | **Auto-cadastro habilitado** exigindo **E-mail corporativo**, **Nome** e **SN (Número Funcional de 7 dígitos numéricos)** + senha (além da gestão/cadastro pelo Gestor). |
| **D2** | **Atribuição de Chamados** | **Ambas:** o Gestor pode atribuir diretamente E o Técnico pode assumir chamados disponíveis na fila da sua Unidade. |
| **D3** | **Visibilidade no Mesmo Local** | **Sim:** o Solicitante vê apenas os seus chamados na listagem, mas recebe um alerta não-sensível ao selecionar um `Local` que já possui chamados abertos. |
| **D4** | **Reabertura da Solicitação** | **Permitida sem limite de prazo**, tanto pelo **Gestor** quanto pelo próprio **Solicitante** (em seus chamados concluídos), mediante justificativa obrigatória. |
| **D5** | **Limites de Mídia por Etapa** | **Máximo de 5 fotos** (comprimidas no cliente para máx. 1920px / ~500 KB cada) e **1 vídeo curto de até 30 segundos / 50 MB** (validação cliente em `48 MB` para margem segura no Supabase Storage). |
| **D6** | **Cadastro de Materiais** | **Entrada livre estruturada + autocomplete** com base nos materiais já utilizados anteriormente (sem trava de estoque no MVP). |
| **D7** | **Stack Tecnológica** | **Next.js + Supabase** (Next.js Static Export PWA no frontend + API Backend Node.js/TypeScript + Supabase PostgreSQL, Auth e Storage). |
| **D8** | **Hospedagem** | **GitHub Pages (Frontend)** + **Render (Backend API)** + **Supabase (Banco de Dados, Auth e Storage)**. |

---

## 5. Requisitos Não Funcionais

- **RNF-01 — Mobile-First e PWA em Hospedagem Estática:** Frontend **Next.js (`output: 'export'`) + PWA** servido via HTTPS no **GitHub Pages**, responsivo de `360px` a `1920px+`, instalável na tela inicial (Android e iOS).
- **RNF-02 — Performance em Redes Móveis:** First Contentful Paint (FCP) `< 1.8s` em 4G; tempo de resposta `p95 < 300ms` para listagens paginadas; compressão automática de imagens no navegador antes do upload (reduzindo fotos de 8 MB para ~400-500 KB).
- **RNF-03 — Upload Resiliente e Direto:** Envio direto para bucket privado do **Supabase Storage** via **Signed Upload URLs** emitidas pelo Backend do Render, com validação estrita no cliente (`<= 5 fotos`, `1 vídeo <= 30s` e `<= 48 MB` para respeitar com folga o teto de `50 MB` do Supabase Storage).
- **RNF-04 — Segurança, JWT e Defesa em Profundidade:** Autenticação gerenciada pelo **Supabase Auth**; o Backend no **Render** valida o JWT em todas as requisições, aplica RBAC + escopo de `unidade_id` e mantém `SUPABASE_SERVICE_ROLE_KEY` estritamente no servidor (jamais exposta no GitHub Pages). Políticas **RLS (Row Level Security)** ativas no PostgreSQL do Supabase como camada adicional de proteção.
- **RNF-05 — Auditoria Imutável:** Registros de `historico_status` são estritamente *append-only* (proibido `UPDATE` ou `DELETE`). Cadastros estruturais utilizam inativação lógica (`ativo = false`) para nunca quebrar o histórico passado.
- **RNF-06 — Escalabilidade Multi-Unidade:** Todas as entidades operacionais possuem vínculo explícito com `unidade_id`, permitindo operar de 1 única sede a dezenas de filiais sem refatoração.
- **RNF-07 — Disponibilidade e Resiliência a Cold Start:** Disponibilidade alvo de `99.5%` em horário operacional; RPO `<= 24h` e RTO `<= 2h`. Caso o Backend utilize instância gratuita do Render (que hiberna após inatividade), o frontend exibirá estado amigável de reconexão e o `/api/v1/health` será leve para despertar rápido.
- **RNF-08 — Privacidade (LGPD):** Coleta mínima de dados pessoais (`Nome`, `E-mail corporativo`, `SN`), proteção rigorosa de notas internas contra vazamento para solicitantes e trilha de auditoria administrativa.
- **RNF-09 — Manutenibilidade:** Tipagem estática ponta a ponta (TypeScript), schemas `Zod` compartilhados em monorepo, documentação OpenAPI/Swagger no Backend e migrations SQL versionadas no Supabase.
- **RNF-10 — Acessibilidade e Prevenção de Erros:** Conformidade WCAG 2.1 AA, estados de carregamento explícitos e prevenção de envio duplicado (*idempotency* / bloqueio de duplo clique).

---

## 6. Fluxos de Utilização e Máquina de Estados

### Fluxo Principal Ponta a Ponta (14 Etapas)

```mermaid
sequenceDiagram
    autonumber
    actor S as Solicitante
    participant WEB as Next.js PWA (GitHub Pages)
    participant API as Backend API (Render)
    participant SUPA as Supabase (Auth + Postgres + Storage)
    actor G as Gestor
    actor T as Técnico Manutenção

    S->>WEB: 1. Identifica problema e acessa o Manutix
    S->>WEB: 2-4. Captura até 5 fotos / 1 vídeo (30s), informa local e descrição
    WEB->>API: Solicita Signed Upload URL (valida JWT, MIME e limites)
    API->>SUPA: Gera Signed Upload URL no bucket privado
    SUPA-->>API: Retorna URL assinada
    API-->>WEB: Retorna URL assinada + chave de destino
    WEB->>SUPA: Upload direto da mídia comprimida para Storage
    WEB->>API: 5. Envia criação da solicitação (metadados + chaves)
    API->>SUPA: Grava solicitação + histórico inicial (ABERTA)
    API-->>WEB: Retorna protocolo MNX-AAAA-NNNNNN
    API-->>G: 6. Notifica nova demanda recebida
    G->>API: 7. Analisa mídia/local, ajusta categoria e prioridade (EM_ANALISE)
    G->>API: 8. Atribui técnico (AGUARDANDO_ATENDIMENTO) ou deixa na fila
    API-->>T: Notifica atribuição / disponibilidade
    T->>API: 9. Assume (se na fila) e inicia atendimento (EM_EXECUCAO)
    T->>WEB: 10-11. Registra diagnóstico, solução, materiais e fotos pós-serviço
    WEB->>SUPA: Upload direto das evidências de execução
    T->>API: 12. Finaliza solicitação (CONCLUIDA)
    API-->>S: 13. Notifica conclusão com resumo da solução
    S->>WEB: 14. Consulta resolução, histórico e pode reabrir (sem prazo) se necessário
```

### Máquina de Estados da Solicitação (8 Estados Oficiais)

```mermaid
stateDiagram-v2
    [*] --> ABERTA: Solicitante registra ocorrência

    ABERTA --> EM_ANALISE: Gestor inicia triagem
    ABERTA --> AGUARDANDO_ATENDIMENTO: Triagem rápida com atribuição
    ABERTA --> EM_EXECUCAO: Técnico assume diretamente
    ABERTA --> CANCELADA: Gestor ou Solicitante cancela

    EM_ANALISE --> AGUARDANDO_ATENDIMENTO: Gestor define prioridade e atribui
    EM_ANALISE --> CANCELADA: Gestor cancela (duplicada/improcedente)

    AGUARDANDO_ATENDIMENTO --> EM_EXECUCAO: Técnico inicia atendimento
    AGUARDANDO_ATENDIMENTO --> CANCELADA: Gestor cancela

    EM_EXECUCAO --> AGUARDANDO_MATERIAL: Técnico pausa por falta de insumo
    EM_EXECUCAO --> CONCLUIDA: Técnico/Gestor finaliza com diagnóstico e solução
    EM_EXECUCAO --> CANCELADA: Gestor cancela

    AGUARDANDO_MATERIAL --> EM_EXECUCAO: Material disponível / retoma serviço
    AGUARDANDO_MATERIAL --> CANCELADA: Gestor cancela

    CONCLUIDA --> REABERTA: Gestor ou Solicitante reabre (sem prazo)
    CANCELADA --> REABERTA: Gestor reabre com justificativa

    REABERTA --> AGUARDANDO_ATENDIMENTO: Gestor reatribui demanda
    REABERTA --> EM_EXECUCAO: Técnico assume/retoma execução
```

### Tabela de Regras de Transição de Status

| Origem | Destino | Quem Pode Executar | Pré-condições e Campos Obrigatórios | Notificações Disparadas |
| :--- | :--- | :--- | :--- | :--- |
| `(Novo)` | `ABERTA` | Todos | Local, descrição e ao menos título/categoria ou mídia | Gestor da Unidade |
| `ABERTA` | `EM_ANALISE` | Gestor | — | Solicitante (In-App) |
| `ABERTA` / `EM_ANALISE` | `AGUARDANDO_ATENDIMENTO` | Gestor | Prioridade definida; técnico atribuído (ou liberado na fila) | Técnico atribuído + Solicitante |
| `ABERTA` / `AGUARDANDO_ATENDIMENTO` | `EM_EXECUCAO` | Técnico / Gestor | Técnico responsável vinculado; grava `execucao_iniciada_em` | Solicitante |
| `EM_EXECUCAO` | `AGUARDANDO_MATERIAL` | Técnico / Gestor | **Obrigatório:** justificativa informando material necessário | Gestor + Solicitante |
| `AGUARDANDO_MATERIAL` | `EM_EXECUCAO` | Técnico / Gestor | — | Solicitante |
| `EM_EXECUCAO` | `CONCLUIDA` | Técnico / Gestor | **Obrigatório:** `diagnostico_tecnico` e `solucao_aplicada` (foto pós-serviço configurável por Unidade); grava `concluido_em` | Solicitante + Gestor |
| `ABERTA`..`AGUARDANDO_MATERIAL` | `CANCELADA` | Gestor (ou Solicitante se `ABERTA`) | **Obrigatório:** `motivo_cancelamento` | Solicitante + Técnico (se havia) |
| `CONCLUIDA` | `REABERTA` | **Gestor OU Solicitante (autor)** | **Sem limite de prazo.** **Obrigatório:** justificativa de reabertura; incrementa `reaberta_contagem` | Gestor + Técnico anterior (ou Solicitante + Técnico) |
| `CANCELADA` | `REABERTA` | **Somente Gestor** | **Sem limite de prazo.** **Obrigatório:** justificativa de reabertura; incrementa `reaberta_contagem` | Solicitante + Técnico |

---

## 7. Arquitetura Proposta e Justificativa Tecnológica

### Visão Arquitetural: GitHub Pages + Render + Supabase

```mermaid
flowchart TB
    subgraph Clientes["Dispositivos Clientes"]
        M["Smartphone Solicitante/Técnico (PWA Mobile-First)"]
        D["Desktop Gestor (Painel Web Responsivo)"]
    end

    subgraph GHPages["GitHub Pages (Frontend Estático)"]
        FE["Next.js App Router (output: 'export') + Tailwind + shadcn/ui + Workbox PWA"]
    end

    subgraph Render["Render (Backend Web Service)"]
        API["API Node.js + TypeScript (Fastify Modular + Zod + Swagger + Helmet)"]
        M1["Auth Middleware (JWT Supabase) & RBAC"]
        M2["Cadastros, Solicitações & Máquina de Estados"]
        M3["Signed URLs Mídia, Notificações & KPIs"]
        MAIL["Envio de E-mail (Resend / SMTP)"]
    end

    subgraph Supabase["Supabase (BaaS Gerenciado)"]
        AUTH["Supabase Auth (Login, Auto-Cadastro, Reset Senha)"]
        PG[("PostgreSQL 16 (Supavisor Pooler :6543 + RLS + pg_trgm)")]
        ST[("Supabase Storage (Bucket Privado solicitacoes-midia)")]
    end

    M --> FE
    D --> FE
    M --> AUTH
    D --> AUTH
    M --> API
    D --> API
    M -. "Upload/Download direto via Signed URL" .-> ST
    API --> M1 & M2 & M3
    M1 --> AUTH
    M2 & M3 --> PG
    M3 --> ST
    M3 --> MAIL
```

### Racional Técnico da Arquitetura Escolhida
Como o **GitHub Pages** serve exclusivamente arquivos estáticos (`HTML/CSS/JS`) sem servidor Node.js, a arquitetura separa de forma limpa:
1. **Frontend (GitHub Pages):** **Next.js (App Router)** compilado com `output: 'export'`, utilizando `Tailwind CSS`, `shadcn/ui`, `TanStack Query`, `React Hook Form` + `Zod` e compressão de imagens no cliente (`browser-image-compression`).
2. **Backend (Render):** API REST dedicada em **Node.js + TypeScript (Fastify modular)** rodando como Web Service no Render. Centraliza toda a lógica crítica que nunca deve ficar no navegador: validação de JWT do Supabase, verificação de RBAC por Unidade, regras da Máquina de Estados, geração de protocolo `MNX-AAAA-NNNNNN`, emissão de Signed Upload/Download URLs, bloqueio de comentários internos para solicitantes, cálculos de KPIs e disparo de e-mails transacionais.
3. **Dados, Autenticação e Mídia (Supabase):** **PostgreSQL 16** (conectado pelo Backend via Supavisor Transaction Pooler porta `6543`), **Supabase Auth** (login, recuperação de senha, auto-cadastro) e **Supabase Storage** (bucket privado `solicitacoes-midia`).

> [!WARNING]
> **4 Cuidados Técnicos Obrigatórios desta Topologia (GitHub Pages + Render + Supabase):**
> 1. **Next.js no GitHub Pages:** configurar `output: 'export'`, `images: { unoptimized: true }`, `trailingSlash: true`, `basePath` dinâmico para o repositório (ex.: `/manutix`) e criar o arquivo vazio **`public/.nojekyll`** (sem ele, o Jekyll do GitHub Pages ignora a pasta `_next/` e quebra o site). Evitar rotas dinâmicas SSR usando query params (`/solicitacoes/detalhe?id=...`) ou fallback SPA.
> 2. **Isolamento de Segredos:** o frontend no GitHub Pages recebe **apenas** `NEXT_PUBLIC_API_URL` (Render), `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`. As chaves `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` e `RESEND_API_KEY` ficam **exclusivamente** nas variáveis de ambiente do Render.
> 3. **Limite de 50 MB do Supabase Storage:** no plano gratuito do Supabase, o limite máximo por arquivo é de `50 MB`. O frontend e o backend devem validar teto de **`48 MB`** e duração **`<= 30s`** (lida via `HTMLVideoElement.duration`) antes de solicitar a Signed Upload URL.
> 4. **CORS e Cold Start no Render:** configurar CORS no Backend do Render aceitando apenas o domínio oficial do GitHub Pages e `http://localhost:3000`. Caso o Render opere no plano gratuito (hibernação após 15 min sem tráfego), implementar feedback visual amigável no frontend na primeira requisição.

### Estimativa de Custo Operacional Inicial
- **GitHub Pages:** Gratuito (`US\$ 0/mês`).
- **Supabase:** Plano Free (`US\$ 0/mês`, até 500 MB de banco e 1 GB de Storage) na fase piloto; Plano Pro (`US\$ 25/mês`, 8 GB banco + 100 GB Storage) quando o volume de vídeos e fotos crescer em produção.
- **Render:** Plano Free (`US\$ 0/mês`, com hibernação por inatividade) para homologação/piloto inicial; Plano Starter (`US\$ 7/mês`, sempre ativo sem *cold start*) recomendado para operação diária contínua.
- **Total estimado:** **`US\$ 0/mês`** no piloto inicial até **`US\$ 32/mês`** em produção contínua sem hibernação.

---

## 8. Modelagem do Banco de Dados (Supabase PostgreSQL)

### Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
    UNIDADES ||--o{ SETORES : possui
    UNIDADES ||--o{ LOCAIS : contem
    UNIDADES ||--o{ USUARIO_PERFIS_UNIDADE : vincula
    UNIDADES ||--o{ SOLICITACOES : recebe
    UNIDADES ||--o{ CATEGORIAS : personaliza

    SETORES ||--o{ LOCAIS : agrupa
    SETORES ||--o{ SOLICITACOES : localiza
    LOCAIS ||--o{ SOLICITACOES : origina

    USUARIOS ||--o{ USUARIO_PERFIS_UNIDADE : exerce
    PERFIS ||--o{ USUARIO_PERFIS_UNIDADE : define
    PERFIS ||--o{ PERFIL_PERMISSOES : possui
    PERMISSOES ||--o{ PERFIL_PERMISSOES : compoe

    USUARIOS ||--o{ SOLICITACOES : solicita
    USUARIOS ||--o{ SOLICITACAO_RESPONSAVEIS : atende
    USUARIOS ||--o{ COMENTARIOS : escreve
    USUARIOS ||--o{ HISTORICO_STATUS : registra
    USUARIOS ||--o{ SERVICOS_EXECUTADOS : executa
    USUARIOS ||--o{ NOTIFICACOES : recebe

    CATEGORIAS ||--o{ SOLICITACOES : classifica
    PRIORIDADES ||--o{ SOLICITACOES : prioriza

    SOLICITACOES ||--o{ SOLICITACAO_RESPONSAVEIS : historico_atribuicao
    SOLICITACOES ||--o{ HISTORICO_STATUS : trilha_auditoria
    SOLICITACOES ||--o{ COMENTARIOS : dialogos
    SOLICITACOES ||--o{ ANEXOS : evidencias
    SOLICITACOES ||--o{ SERVICOS_EXECUTADOS : atendimentos
    SOLICITACOES ||--o{ MATERIAIS_UTILIZADOS : insumos
    SOLICITACOES ||--o{ NOTIFICACOES : gera

    SERVICOS_EXECUTADOS ||--o{ MATERIAIS_UTILIZADOS : consome
    SERVICOS_EXECUTADOS ||--o{ ANEXOS : comprova
    COMENTARIOS ||--o{ ANEXOS : anexa
```

### Dicionário de Entidades (15+ Tabelas)

1. **`unidades`:** `id` (UUID PK), `codigo` (VARCHAR unique), `nome` (VARCHAR), `cnpj_identificador` (VARCHAR nullable), `endereco`, `cidade`, `uf`, `fuso_horario` (default `America/Sao_Paulo`), `dominios_email_permitidos` (TEXT[] — para validar auto-cadastro corporativo), `configuracoes_json` (JSONB: ex. `permitir_auto_atribuicao: true`, `exigir_foto_conclusao: false`), `ativo` (BOOLEAN), `criado_em`, `atualizado_em` (TIMESTAMPTZ).
2. **`usuarios`:** `id` (UUID PK referenciando `auth.users(id)` no Supabase Auth), `sn` (`CHAR(7)` `UNIQUE NOT NULL` com constraint `CHECK (sn ~ '^[0-9]{7}$')` — **Número Funcional de 7 dígitos**), `nome` (VARCHAR(150) NOT NULL), `email` (VARCHAR(255) UNIQUE NOT NULL), `telefone` (VARCHAR nullable), `cargo` (VARCHAR nullable), `avatar_chave` (TEXT nullable), `ativo` (BOOLEAN default `true`), `ultimo_login_em` (TIMESTAMPTZ nullable), `criado_em`, `atualizado_em`. *(A senha é armazenada e gerenciada nativamente pelo `auth.users` do Supabase).*
3. **`perfis`:** `id` (UUID PK), `codigo` (ENUM: `SOLICITANTE`, `MANUTENCAO`, `GESTOR`), `nome`, `descricao`, `ativo`.
4. **`permissoes` e `perfil_permissoes`:** `id` (UUID PK), `codigo` (VARCHAR unique, ex.: `solicitacao:criar`, `solicitacao:reabrir`), `modulo`, `descricao`; tabela associativa `(perfil_id, permissao_id)`.
5. **`usuario_perfis_unidade`:** `id` (UUID PK), `usuario_id` (FK), `perfil_id` (FK), `unidade_id` (FK), `ativo` (BOOLEAN), `criado_em`. Constraint unique `(usuario_id, perfil_id, unidade_id)`.
6. **`setores`:** `id` (UUID PK), `unidade_id` (FK), `nome` (VARCHAR), `sigla` (VARCHAR nullable), `descricao` (TEXT nullable), `ativo` (BOOLEAN), `criado_em`, `atualizado_em`. Unique `(unidade_id, nome)`.
7. **`locais`:** `id` (UUID PK), `unidade_id` (FK), `setor_id` (FK), `nome` (VARCHAR, ex.: "Sala 204"), `bloco_predio` (VARCHAR nullable), `andar` (VARCHAR nullable), `ponto_referencia` (VARCHAR nullable), `codigo_etiqueta_qr` (VARCHAR unique nullable — pronto para V2), `ativo` (BOOLEAN), `criado_em`, `atualizado_em`.
8. **`categorias`:** `id` (UUID PK), `unidade_id` (FK nullable — `NULL` indica categoria global), `nome` (VARCHAR: Elétrica, Hidráulica, Climatização, Predial, Mobiliário, Serralheria, Equipamentos, Outros), `descricao`, `icone`, `cor_hex`, `sla_atendimento_horas` (INT nullable), `sla_resolucao_horas` (INT nullable), `ativo` (BOOLEAN), `criado_em`.
9. **`prioridades`:** `id` (UUID PK), `codigo` (`BAIXA`, `MEDIA`, `ALTA`, `URGENTE`), `nome`, `nivel_peso` (INT 1..4), `cor_hex`, `sla_referencia_horas` (INT), `padrao_abertura` (BOOLEAN), `ativo` (BOOLEAN).
10. **`solicitacoes`:** `id` (UUID PK), `protocolo` (VARCHAR(20) unique, ex.: `MNX-2026-000001`), `unidade_id` (FK), `setor_id` (FK), `local_id` (FK), `solicitante_id` (FK `usuarios`), `categoria_id` (FK nullable), `prioridade_id` (FK nullable), `responsavel_atual_id` (FK nullable `usuarios`), `titulo` (VARCHAR(160)), `descricao` (TEXT), `complemento_local` (VARCHAR nullable), `status` (ENUM dos 8 estados), `aberto_em` (TIMESTAMPTZ), `triado_em` (TIMESTAMPTZ nullable), `primeiro_atendimento_em` (TIMESTAMPTZ nullable — base do **TMA**), `execucao_iniciada_em` (TIMESTAMPTZ nullable), `concluido_em` (TIMESTAMPTZ nullable — base do **TMR**), `cancelado_em` (TIMESTAMPTZ nullable), `motivo_cancelamento` (TEXT nullable), `reaberta_contagem` (INT default 0), `criado_em`, `atualizado_em`.
11. **`solicitacao_responsaveis`:** `id` (UUID PK), `solicitacao_id` (FK), `tecnico_id` (FK `usuarios`), `atribuido_por_id` (FK `usuarios`), `papel` (ENUM: `RESPONSAVEL_PRINCIPAL`, `APOIO`), `ativo` (BOOLEAN), `atribuido_em` (TIMESTAMPTZ), `encerrado_em` (TIMESTAMPTZ nullable), `motivo_troca` (TEXT nullable).
12. **`historico_status` (Append-Only):** `id` (UUID PK), `solicitacao_id` (FK), `status_anterior` (ENUM nullable), `status_novo` (ENUM), `alterado_por_id` (FK `usuarios`), `observacao_justificativa` (TEXT nullable), `criado_em` (TIMESTAMPTZ).
13. **`comentarios`:** `id` (UUID PK), `solicitacao_id` (FK), `autor_id` (FK `usuarios`), `mensagem` (TEXT), `interno` (BOOLEAN default `false` — `true` visível apenas a Manutenção/Gestor), `criado_em`, `atualizado_em`.
14. **`anexos`:** `id` (UUID PK), `solicitacao_id` (FK), `servico_executado_id` (FK nullable), `comentario_id` (FK nullable), `enviado_por_id` (FK `usuarios`), `contexto` (ENUM: `ABERTURA`, `DIAGNOSTICO`, `EXECUCAO_EVIDENCIA`, `COMENTARIO`), `tipo_arquivo` (ENUM: `IMAGEM`, `VIDEO`, `DOCUMENTO`), `chave_storage` (TEXT), `thumbnail_chave` (TEXT nullable), `nome_original` (VARCHAR), `mime_type` (VARCHAR), `tamanho_bytes` (BIGINT), `largura_px` (INT nullable), `altura_px` (INT nullable), `duracao_segundos` (INT nullable), `criado_em`.
15. **`servicos_executados`:** `id` (UUID PK), `solicitacao_id` (FK), `tecnico_id` (FK `usuarios`), `diagnostico_tecnico` (TEXT), `solucao_aplicada` (TEXT), `causa_identificada` (VARCHAR nullable), `iniciado_em` (TIMESTAMPTZ), `finalizado_em` (TIMESTAMPTZ nullable), `tempo_efetivo_minutos` (INT nullable), `observacoes_finais` (TEXT nullable), `criado_em`, `atualizado_em`. *(Permite múltiplos ciclos em caso de reabertura sem sobrescrever atendimentos anteriores).*
16. **`materiais_utilizados`:** `id` (UUID PK), `servico_executado_id` (FK), `solicitacao_id` (FK), `descricao_material` (VARCHAR), `quantidade` (NUMERIC(10,2)), `unidade_medida` (VARCHAR: `UN`, `M`, `M2`, `KG`, `L`, `CX`, `PAR`), `codigo_interno` (VARCHAR nullable), `observacao` (TEXT nullable), `criado_em`.
17. **`notificacoes`:** `id` (UUID PK), `usuario_id` (FK `usuarios`), `solicitacao_id` (FK nullable), `tipo_evento` (VARCHAR), `titulo` (VARCHAR), `resumo` (TEXT), `canal` (ENUM: `IN_APP`, `EMAIL`, `PUSH`), `lida` (BOOLEAN default `false`), `lida_em` (TIMESTAMPTZ nullable), `status_entrega` (ENUM: `PENDENTE`, `ENVIADA`, `FALHA`), `erro_detalhe` (TEXT nullable), `criado_em`.

### Estratégia de Índices Essenciais
- `idx_usuarios_sn` único em `usuarios(sn)` — validação e busca rápida por Número Funcional.
- `(unidade_id, status, prioridade_id, aberto_em DESC)` em `solicitacoes` — acelera a fila do Gestor.
- `(solicitante_id, aberto_em DESC)` em `solicitacoes` — acelera "Minhas Solicitações".
- `(responsavel_atual_id, status)` em `solicitacoes` — acelera "Meus Atendimentos" do técnico.
- `(local_id, categoria_id, aberto_em)` em `solicitacoes` — acelera o detector de **solicitações recorrentes** e o aviso de duplicidade na abertura.
- `(usuario_id, lida, criado_em DESC)` em `notificacoes` — acelera o contador de notificações não lidas.
- Índices GIN com `pg_trgm` em `solicitacoes(titulo, descricao)` e `locais(nome)` para busca textual rápida.

---

## 9. Estrutura de Telas, Navegação e Indicadores Gerenciais

### Arquitetura de Navegação Adaptativa

```mermaid
flowchart LR
    AUTH["T01/T01A/T02 Login, Auto-Cadastro (SN) e Recuperação"] --> ROLE{"Perfil Ativo"}
    ROLE -->|"Solicitante (Mobile-First)"| MB_SOL["Bottom Nav: Início | Nova (+) | Minhas | Alertas"]
    ROLE -->|"Manutenção (Mobile-First)"| MB_TEC["Bottom Nav: Meus | Fila | Histórico | Alertas"]
    ROLE -->|"Gestor (Desktop + Mobile)"| SB_GES["Sidebar: Dashboard | Solicitações | Cadastros | Relatórios"]
```

### Catálogo de Telas
- **Acesso Comum:**
  - `T01 - Login`: e-mail corporativo e senha + link para auto-cadastro e recuperação.
  - `T01A - Auto-Cadastro Corporativo`: campos obrigatórios **Nome completo**, **E-mail corporativo** (validado contra domínio da instituição), **SN (Número Funcional de exatos 7 dígitos numéricos)**, Unidade de lotação e Senha.
  - `T02 - Recuperação de Senha`, `T03 - Meu Perfil` (exibe `SN` e preferências), `T04 - Central de Notificações`.
- **Solicitante:**
  - `T05 - Início / Minhas Solicitações`: botão de destaque *"Registrar Problema"*, contadores rápidos e lista com miniatura, protocolo, local e status.
  - `T06 - Nova Solicitação`: captura direta pela câmera ou galeria (até **5 fotos** e **1 vídeo de até 30s / 50 MB**) -> seleção Unidade/Setor/Local (com aviso não-sensível caso já existam chamados abertos no mesmo local) -> categoria sugerida e descrição -> envio com barra de progresso.
  - `T07 - Detalhe da Solicitação`: protocolo, stepper visual do andamento, galeria de mídias, comentários públicos, card de solução aplicada ao concluir e botão **"Reabrir Solicitação"** (sem limite de prazo quando `status = 'CONCLUIDA'`, exigindo justificativa).
- **Equipe de Manutenção:**
  - `T08 - Fila de Trabalho`: abas *"Meus Atendimentos"* (ordenados por urgência/antiguidade), *"Disponíveis na Unidade"* (para assumir) e *"Histórico"*.
  - `T09 - Execução Técnica`: visualização de mídias e local, barra de ação contextual (`Assumir`, `Iniciar`, `Aguardando Material`, `Concluir`), abas *Detalhes*, *Comentários (Público vs Interno com destaque visual de segurança)* e *Serviço & Materiais* (diagnóstico, solução, insumos com autocomplete + entrada livre e até 5 fotos / 1 vídeo pós-serviço).
- **Gestor de Manutenção:**
  - `T10 - Dashboard Executivo`: KPIs, alertas de atraso/sem triagem, gráficos e ranking de recorrência.
  - `T11 - Central de Solicitações`: filtros avançados, alternância **Tabela** / **Kanban**, ações inline de prioridade e atribuição.
  - `T12 - Detalhe e Auditoria`: controle total (reatribuir, cancelar, reabrir sem prazo) + trilha completa de `historico_status`.
  - `T13 - Estrutura Física`: CRUD Unidades -> Setores -> Locais.
  - `T14 - Catálogos Operacionais`: Categorias e Prioridades/SLA.
  - `T15 - Usuários e Permissões`: gestão de contas (incluindo `SN`), vínculos de Unidade e Perfis.
  - `T16 - Relatórios e Exportação`: filtros consolidados e exportação CSV (MVP).

### Especificação dos 11 Indicadores Gerenciais

| # | Indicador | Fórmula / Regra de Cálculo | Visualização | Objetivo de Gestão |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Total de solicitações** | `COUNT(id)` no período (`aberto_em`) + variação % vs. período anterior | Card KPI + Série Temporal | Medir volume total de demanda |
| 2 | **Solicitações abertas** | `COUNT(id)` em estados não finais (`ABERTA`, `EM_ANALISE`, `AGUARDANDO_ATENDIMENTO`, `AGUARDANDO_MATERIAL`, `REABERTA`) | Card KPI (destacando `ABERTA` sem triagem) | Monitorar backlog ativo |
| 3 | **Solicitações em execução** | `COUNT(id)` com `status = 'EM_EXECUCAO'` | Card KPI | Medir carga instantânea da equipe |
| 4 | **Solicitações concluídas** | `COUNT(id)` com `status = 'CONCLUIDA'` (`concluido_em` no período) + taxa de resolução % | Card KPI + Comparativo | Medir vazão e capacidade de entrega |
| 5 | **Tempo Médio de Atendimento (TMA)** | `AVG(execucao_iniciada_em - aberto_em)` + mediana (`p50`) e `p90` | Card KPI + Tendência | Medir tempo até o início efetivo do reparo |
| 6 | **Tempo Médio de Resolução (TMR)** | `AVG(concluido_em - aberto_em)` das concluídas, segregando tempo em `AGUARDANDO_MATERIAL` | Card KPI + Tendência | Medir lead time total percebido pelo usuário |
| 7 | **Demandas por categoria** | `COUNT(*)` e `%` agrupado por `categoria_id` | Gráfico de barras horizontais | Identificar especialidades com maior demanda |
| 8 | **Demandas por unidade e setor** | `COUNT(*)` agrupado por `unidade_id -> setor_id` | Ranking / Treemap | Localizar áreas críticas de infraestrutura |
| 9 | **Produtividade por funcionário** | Por técnico: Ativas, Concluídas no período, TMR individual e Taxa de Reabertura (%) | Tabela comparativa | Equilibrar carga e medir qualidade (evitar retrabalho) |
| 10 | **Solicitações por prioridade** | `COUNT(*)` por `prioridade_id` cruzado com status de atraso SLA | Barras empilhadas / Donut | Garantir foco em urgências reais |
| 11 | **Solicitações recorrentes** | Agrupamento `(local_id, categoria_id)` com `COUNT(*) >= 3` nos últimos 90 dias OU `reaberta_contagem >= 1` | Lista de alertas acionáveis | Apontar ativos/locais que exigem troca definitiva |

---

## 10. Plano de Desenvolvimento por Fases (MVP)

### Fase 0 — Fundação do Projeto, Monorepo e Setup Supabase/Pages/Render
1. **Objetivo:** Estruturar o monorepo, configurar o projeto Next.js compatível com GitHub Pages, a API Node.js/TypeScript para o Render e o ambiente Supabase.
2. **Funcionalidades envolvidas:** Base técnica e Design System para todo o sistema.
3. **Tarefas técnicas:** Inicializar monorepo (`pnpm workspaces`) com `apps/web` (Next.js App Router com `output: 'export'`, `images: { unoptimized: true }`, `trailingSlash: true`, `public/.nojekyll`), `apps/api` (Fastify + TypeScript + Swagger + Helmet + CORS) e `packages/shared` (schemas `Zod` compartilhados, incluindo validação de `SN` 7 dígitos); criar projeto no Supabase (PostgreSQL 16 + Auth + bucket privado `solicitacoes-midia`); configurar endpoint `/api/v1/health` no Render; configurar Tailwind + `shadcn/ui` com os tokens visuais do Manutix.
4. **Dependências:** Decisões `D7` e `D8` aprovadas (concluído).
5. **Critérios de conclusão (DoD):** Build estático do Next.js (`apps/web/out`) gera sem erros com `.nojekyll` presente; API local/Render responde `200 OK` em `/api/v1/health` conectada ao PostgreSQL do Supabase.
6. **Entregáveis:** Monorepo estruturado, migrations iniciais SQL, configuração base de deploy e tokens visuais.
7. **Riscos e pontos de atenção:** Uso acidental de recursos SSR do Next.js incompatíveis com `output: 'export'`; validar build estático desde o primeiro commit.

### Fase 1 — Autenticação Supabase, Auto-Cadastro (SN 7 dígitos), RBAC e Cadastros Estruturais
1. **Objetivo:** Garantir login, auto-cadastro validado e cadastros mestres multi-unidade.
2. **Funcionalidades envolvidas:** `RF-01`, `RF-01A`, `RF-02`, `RF-03`, `RF-05` a `RF-10`.
3. **Tarefas técnicas:** Executar migrations das tabelas `unidades`, `usuarios` (com `sn CHAR(7) UNIQUE CHECK (sn ~ '^[0-9]{7}$')`), `perfis`, `permissoes`, `usuario_perfis_unidade`, `setores`, `locais`, `categorias` e `prioridades`; criar seed idempotente (3 perfis, 4 prioridades, categorias base, unidade matriz e Gestor inicial); implementar tela `T01A` de Auto-Cadastro (Nome, E-mail corporativo, `SN` 7 dígitos, Unidade e Senha) integrada ao Supabase Auth + endpoint no Render que grava perfil `SOLICITANTE`; implementar middleware JWT do Supabase + `RolesGuard` + `UnitScopeGuard` no Render; construir telas `T01` a `T03` e `T13` a `T15`.
4. **Dependências:** Fase 0 concluída.
5. **Critérios de conclusão (DoD):** Auto-cadastro rejeita `SN` duplicado ou diferente de 7 dígitos numéricos e rejeita domínio não autorizado; usuário sem perfil `GESTOR` recebe `403` em rotas admin; isolamento entre Unidades validado.
6. **Entregáveis:** Autenticação Supabase + Auto-Cadastro com `SN`, RBAC no Render e CRUDs administrativos.
7. **Riscos e pontos de atenção:** Dessincronização entre `auth.users` (Supabase) e tabela `public.usuarios`; executar criação do perfil em fluxo transacional seguro no Backend ou trigger SQL.

### Fase 2 — Motor de Mídia (Supabase Storage) e Fluxo de Abertura do Solicitante
1. **Objetivo:** Permitir registro mobile em menos de 30 segundos com captura de fotos/vídeos e aviso de duplicidade.
2. **Funcionalidades envolvidas:** `RF-12` a `RF-18`.
3. **Tarefas técnicas:** Criar migrations de `solicitacoes`, `anexos` e `historico_status`; implementar geração de Signed Upload/Download URLs no Backend Render para o bucket privado do Supabase Storage; implementar componente mobile de captura/galeria aplicando os limites aprovados (**máx. 5 fotos** com `browser-image-compression` para `~500 KB` / `1920px` + **1 vídeo `<= 30s` / `48 MB`**); implementar gerador transacional de protocolo `MNX-AAAA-NNNNNN`; implementar telas `T05`, `T06` (com aviso de chamados já abertos no mesmo Local) e `T07`.
4. **Dependências:** Fase 1 concluída.
5. **Critérios de conclusão (DoD):** Upload direto ao Supabase Storage funciona sem passar binários pelo Render; trava impede enviar mais de 5 fotos ou vídeo acima de 30s / 48 MB; solicitação cria registro inicial em `historico_status` (`ABERTA`).
6. **Entregáveis:** Fluxo completo do Solicitante funcional em viewport mobile (`360px+`).
7. **Riscos e pontos de atenção:** Vídeos `.mov` do iOS e limite rígido de 50 MB do Supabase Free; validar duração e tamanho antes do upload.

### Fase 3 — Máquina de Estados, Triagem e Distribuição (Visão Gestor)
1. **Objetivo:** Dar ao Gestor controle sobre triagem, priorização, fila e atribuição (compatível com auto-atribuição).
2. **Funcionalidades envolvidas:** `RF-20` a `RF-25`, `RF-35`.
3. **Tarefas técnicas:** Criar migration de `solicitacao_responsaveis`; implementar motor centralizado da Máquina de Estados no Render com gravação atômica em `historico_status`; implementar endpoint de listagem avançada com paginação, busca `pg_trgm` e filtros combinados; construir telas `T11` (Tabela + Kanban) e `T12` (Auditoria e Ações do Gestor).
4. **Dependências:** Fase 2 concluída.
5. **Critérios de conclusão (DoD):** Transições inválidas retornam `422`; toda alteração de status/responsável gera auditoria; filtros respondem em `< 300ms`.
6. **Entregáveis:** Motor de workflow blindado e Central de Triagem do Gestor.
7. **Riscos e pontos de atenção:** Concorrência quando Gestor atribui e Técnico assume ao mesmo tempo; mitigar com `optimistic locking` na transação SQL.

### Fase 4 — Atendimento em Campo, Materiais e Conclusão/Reabertura (Sem Prazo)
1. **Objetivo:** Equipar a equipe de manutenção em campo e habilitar a reabertura sem limite de prazo.
2. **Funcionalidades envolvidas:** `RF-24`, `RF-26` a `RF-34`.
3. **Tarefas técnicas:** Criar migrations de `servicos_executados` e `materiais_utilizados`; implementar endpoints de **Assumir chamado**, iniciar execução, pausar em `AGUARDANDO_MATERIAL`, registrar diagnóstico/solução, registrar materiais (autocomplete + entrada livre), anexar evidências pós-serviço (até 5 fotos + 1 vídeo 30s/50MB) e concluir; implementar **Reabertura sem limite de prazo** pelo Gestor e pelo Solicitante autor com justificativa obrigatória preservando ciclos anteriores; construir telas `T08` e `T09` e atualizar `T07`.
4. **Dependências:** Fase 3 concluída.
5. **Critérios de conclusão (DoD):** Técnico assume ou recebe chamado e conclui com diagnóstico/solução/materiais; Solicitante e Gestor conseguem reabrir chamados concluídos a qualquer tempo preservando histórico anterior.
6. **Entregáveis:** Fluxo operacional completo da Equipe de Manutenção e ciclo de reabertura.
7. **Riscos e pontos de atenção:** Perda de preenchimento em área com sinal fraco; salvar rascunho automático no `localStorage`.

### Fase 5 — Comunicação (Comentários), Notificações e PWA no GitHub Pages
1. **Objetivo:** Fechar a comunicação assíncrona segura e ativar a experiência PWA instalável.
2. **Funcionalidades envolvidas:** `RF-31`, `RF-36` e `RNF-01`.
3. **Tarefas técnicas:** Criar migrations de `comentarios` e `notificacoes`; implementar endpoints de comentários garantindo DTO separado para `SOLICITANTE` (nunca recebe `interno = true`); implementar disparo de notificações `IN_APP` e e-mails transacionais no Render (`Resend`/SMTP); construir tela `T04`; configurar manifesto PWA, ícones Manutix e Service Worker compatível com `basePath` do GitHub Pages.
4. **Dependências:** Fase 4 concluída.
5. **Critérios de conclusão (DoD):** Teste automatizado comprova isolamento de notas internas; notificações disparam nos eventos-chave (incluindo reabertura); PWA instalável via Chrome Android e Safari iOS a partir do GitHub Pages.
6. **Entregáveis:** Módulo de comunicação, notificações e PWA instalável.
7. **Riscos e pontos de atenção:** Escopo do Service Worker no subpath do GitHub Pages; registrar `sw.js` relativo ao `basePath`.

### Fase 6 — Dashboard de Indicadores Gerenciais, Recorrência e Relatórios
1. **Objetivo:** Disponibilizar os 11 indicadores gerenciais e exportação CSV.
2. **Funcionalidades envolvidas:** `RF-38` e `RF-39`.
3. **Tarefas técnicas:** Implementar queries SQL agregadas no PostgreSQL do Supabase para os 11 KPIs (TMA, TMR, produtividade com taxa de reabertura e recorrência por `local_id + categoria_id`); implementar exportação CSV UTF-8 com BOM no Render; construir telas `T10` e `T16`.
4. **Dependências:** Fase 4 concluída.
5. **Critérios de conclusão (DoD):** Os 11 indicadores conferem com massa de teste controlada; CSV abre corretamente acentuado no Excel.
6. **Entregáveis:** Dashboard Gerencial completo e exportador CSV.
7. **Riscos e pontos de atenção:** Distorção de médias por outliers; exibir mediana (`p50`) junto à média.

### Fase 7 — Políticas RLS, Hardening, Testes E2E e Publicação Piloto
1. **Objetivo:** Blindar segurança (API + RLS), validar em celulares reais e publicar os 3 ambientes em produção piloto.
2. **Funcionalidades envolvidas:** Transversal a todo o MVP.
3. **Tarefas técnicas:** Habilitar e testar **RLS (Row Level Security)** nas tabelas do Supabase; completar suíte unitária, integração anti-IDOR e E2E Playwright; configurar GitHub Actions para build e deploy automático do Next.js no **GitHub Pages**; configurar Web Service no **Render** com variáveis seguras e CORS restrito; executar testes físicos em Android e iOS; validar backup do Supabase e lançar operação piloto.
4. **Dependências:** Fases 0 a 6 concluídas.
5. **Critérios de conclusão (DoD):** Suíte automatizada 100% verde; fluxo completo validado em Android e iOS físicos via URL do GitHub Pages; zero vazamento de chaves no bundle estático.
6. **Entregáveis:** Manutix MVP publicado (GitHub Pages + Render + Supabase), pipelines CI/CD e runbook.
7. **Riscos e pontos de atenção:** Latência de *cold start* no plano Free do Render; documentar opção de upgrade para Starter (`US\$ 7/mês`) na virada para produção plena.

---

## 11. Definição Clara do MVP vs. Anti-Escopo

### O que Compõe o MVP
Ciclo operacional completo: **Auto-Cadastro (`Nome`, `E-mail`, `SN` 7 dígitos) -> Identificar -> Registrar (até 5 fotos + 1 vídeo 30s/50MB, alerta de Local) -> Triar/Priorizar -> Atribuir ou Assumir -> Executar (Diagnóstico, Solução, Materiais livre+autocomplete, Evidências) -> Concluir -> Reabrir (Gestor ou Solicitante, sem prazo) -> Notificar -> Medir com os 11 Indicadores**.

### Anti-Escopo Explícito (Fora do MVP)
- Aplicativos nativos na Apple App Store e Google Play (o PWA Mobile-First atende captura e instalação).
- Modo 100% Offline com fila de sincronização de vídeos pesados.
- Controle contábil de estoque/almoxarifado, ordens de compra ou integração ERP.
- Manutenção preventiva automática por calendário/horímetro.
- Chat em tempo real via WebSockets (substituído por comentários e notificações).

---

## 12. Estratégia de Testes e Garantia de Qualidade

- **Testes Unitários (Vitest):** 100% de cobertura na Máquina de Estados, validação do `SN` de 7 dígitos, gerador de protocolo e cálculos de TMA/TMR/recorrência.
- **Testes de Integração de API (Supertest + Supabase/Postgres de teste):**
  - **Segurança Anti-IDOR:** comprovar que Solicitante A não lê/comenta/reabre chamado de Solicitante B, nunca recebe `interno = true`, e usuário da Unidade 1 não acessa Unidade 2.
  - **Atomicidade:** comprovar que toda transição de status grava registro em `historico_status`.
- **Testes End-to-End (Playwright):** simulação dos 14 passos + reabertura sem prazo com emulação mobile (`iPhone 14` / `Pixel 7`) e desktop (`1440x900`).
- **Checklist em Dispositivos Físicos (Android + iOS):** câmera traseira via PWA no GitHub Pages, rotação EXIF, gravação/reprodução de vídeo `.mov`/`.mp4` (`playsinline`) até 30s/48 MB e instalação na tela inicial.

---

## 13. Implantação, Ambientes e Publicação

- **Ambientes:** `Local` (Next.js dev + API local + projeto Supabase Dev), `Staging` (branch de homologação + Supabase Staging) e `Produção`.
- **Pipeline de Publicação:**
  1. **Frontend (GitHub Actions -> GitHub Pages):** `Lint & Typecheck` -> `Build Next.js Static Export` (`next build` gerando `out/` com `.nojekyll`) -> `actions/deploy-pages`.
  2. **Backend (GitHub -> Render):** `Testes Unitários/Integração` -> Build Docker/Node no Render -> healthcheck automático em `/api/v1/health`.
  3. **Banco de Dados (Supabase CLI / GitHub Actions):** aplicação versionada de migrations SQL (`supabase db push`) antes da publicação de novas rotas na API.
- **Estratégia de Rollout Piloto:** Iniciar por **1 unidade ou bloco piloto** durante 2 semanas, ajustar categorias/locais conforme o uso real e depois expandir para toda a instituição.

---

## 14. Segurança, Governança e Manutenção Contínua

- **Isolamento de Credenciais:** `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` e chaves SMTP/Resend residem exclusivamente no **Render**. O **GitHub Pages** contém apenas chaves públicas (`NEXT_PUBLIC_*`).
- **Defesa em Profundidade (API + RLS):** O Backend no Render valida JWT, RBAC e `unidade_id`; adicionalmente, o PostgreSQL do Supabase mantém **Row Level Security (RLS)** ativo para bloquear acessos diretos indevidos via `anon key`.
- **Privacidade de Mídias:** Bucket `solicitacoes-midia` **100% privado** no Supabase Storage; leitura e upload apenas via **Signed URLs** temporárias emitidas pelo Backend após checagem de permissão.
- **Backup e Observabilidade:** Backups automatizados do Supabase + testes periódicos de restauração; monitoramento de erros via `Sentry` e uptime check em `/api/v1/health` do Render.

---

## 15. Roadmap de Evolução do Produto

```mermaid
flowchart LR
    V1["Onda 1: MVP (Fases 0 a 7) - Auto-Cadastro SN, Fluxo Completo, Reabertura Sem Prazo e 11 KPIs"] --> V2["Onda 2: Versão 2 - QR Codes, Web Push, SLA Ativo e PDF"]
    V2 --> V3["Onda 3: Versão 3+ - Preventiva, Ativos, Estoque, IA e SaaS"]
```

- **Onda 1 — MVP (Fases 0 a 7):** Operação corretiva completa ponta a ponta na stack **Next.js (GitHub Pages) + Backend (Render) + Supabase**.
- **Onda 2 — Versão 2 (Agilidade e Engajamento):**
  - Etiquetas **QR Code por Local** (escaneia e abre `T06` com Unidade/Setor/Local preenchidos).
  - **Web Push Notifications** e integrações opcionais (WhatsApp / Microsoft Teams).
  - Pesquisa rápida de satisfação (1 a 5 estrelas) após conclusão.
  - Motor de **SLA ativo** (alertas antes do vencimento e pausa automática em `AGUARDANDO_MATERIAL`).
  - Rascunho offline em IndexedDB para técnicos em subsolos sem sinal e exportação de relatórios em **PDF**.
- **Onda 3 — Versões Futuras / V3+ (Gestão de Ativos e Escala):**
  - **Manutenção Preventiva e Preditiva** (planos recorrentes de PMOC, elétrica, extintores).
  - **Gestão de Ativos/Patrimônio** (histórico por equipamento, MTBF/MTTR e custo acumulado).
  - **Controle de Estoque de Manutenção e Orçamento**.
  - **Assistente Inteligente (IA Multimodal)** para sugerir título/categoria a partir da foto tirada.
  - **Arquitetura SaaS Multi-Tenant completa** com SSO corporativo (SAML 2.0 / OIDC).
