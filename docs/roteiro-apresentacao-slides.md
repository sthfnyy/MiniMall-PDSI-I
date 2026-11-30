# Roteiro de Apresentação Final — MiniMall (PDSI I - UFPI)

Este documento apresenta o **roteiro completo em 10 slides** para a apresentação final do projeto **MiniMall — Shopping Local Online**, detalhando para cada slide:
- **Estruturação do Slide** (como organizar visualmente os blocos, colunas, hierarquia e destaques na tela)
- **Texto do Slide** (conteúdo objetivo para exibir na apresentação)
- **O que falar** (roteiro de apresentação oral para o professor)

---

## Slide 1: Capa — MiniMall: Shopping Local Online

### Como estruturar as informações no slide
* **Layout limpo e centralizado (ou alinhado à esquerda com bloco de destaque):**
  * **Topo:** Nome do projeto (`MiniMall — Plataforma de Vitrine Local`) em fonte grande e negrito, com o subtítulo da disciplina logo abaixo.
  * **Centro:** Lista horizontal ou em linha única com os nomes dos 4 integrantes e seus usuários do GitHub.
  * **Rodapé (faixa de métricas):** 3 pequenos cartões/badges lado a lado destacando os números gerais do repositório (`74 Issues`, `45 PRs (44 mergeados)`, `420 testes automatizados`) para causar impacto logo na abertura.

### Texto do Slide
* **Título:** MiniMall — Plataforma de Vitrine Local
* **Subtítulo:** Projeto e Desenvolvimento de Sistemas de Informação I (UFPI)
* **Equipe:** Sthefany Moura (`sthfnyy`), Eurikelly Delmondes (`Kellyy-E`), Rober Batista (`roberbsa`) e Caio Rubens (`Crubensf`)
* **Números do Repositório:** 74 Issues | 45 Pull Requests (44 mergeados) | 420 testes automatizados | ~12 semanas

### O que falar
> "Apresentamos o MiniMall, uma plataforma web desenvolvida ao longo da disciplina para conectar pequenos e médios lojistas locais a consumidores, organizada por meio de um fluxo ágil e versionado no GitHub."

---

## Slide 2: O Problema, Objetivo e Arquitetura Técnica

### Como estruturar as informações no slide
* **Layout dividido em 2 colunas (40% esquerda / 60% direita):**
  * **Coluna Esquerda (Contexto):** Bloco de destaque no topo com **O Problema / Objetivo** em 2 frases curtas.
  * **Coluna Direita (Solução Técnica):** 4 cartões empilhados ou em grade `2x2` representando as camadas da **Arquitetura Desacoplada** (`Frontend`, `Backend`, `Banco/Auth/Storage`, `Documentação`), deixando claro como cada tecnologia se separa.

### Texto do Slide
* **Objetivo:** Dar visibilidade a comércios locais com catálogo, busca, contato direto via WhatsApp e programa de pontos por avaliações.
* **Arquitetura Desacoplada:**
  * **Frontend:** React 19 + Vite + Tailwind CSS v4
  * **Backend:** Python + FastAPI + SQLAlchemy Async
  * **Banco, Auth e Storage:** Supabase (PostgreSQL + JWT + Buckets de imagens)
  * **Documentação:** `/docs` (Especificação, Requisitos, Casos de Uso, Diagrama de Classes, BD e Protótipos)

### O que falar
> "Desde o início (Issue #17), estruturamos o projeto de forma desacoplada entre frontend, backend e documentação, permitindo que a equipe trabalhasse em paralelo sem conflitos."

---

## Slide 3: Divisão da Equipe e Responsabilidades

### Como estruturar as informações no slide
* **Layout em grade `2x2` (4 cards de mesmo peso visual):**
  * Cada card representa um integrante, seguindo a mesma ordem interna para facilitar a leitura:
    1. **Nome + `@usuário` no cabeçalho do card** (com destaque de cor ou tag).
    2. **Foco principal** em 1 linha em negrito (ex.: *Módulo do Consumidor e Fluxo Ponta a Ponta*).
    3. **2 a 3 bullets curtos** listando os entregáveis sob sua responsabilidade.

### Texto do Slide
* **Sthefany Moura (`sthfnyy`):** Modelagem de BD, Módulo do Consumidor (Front + Back), Fluxo de Intenção/Compra/Contestação e Integração Geral.
* **Eurikelly Delmondes (`Kellyy-E`):** Prototipagem das 4 visões, Estrutura inicial de pastas e Módulo completo do Lojista (Front + Back + Upload + Testes).
* **Rober Batista (`roberbsa`):** Casos de uso, Backend e integração do Painel Administrativo, Segurança, Testes automatizados e Revisão final do Backend.
* **Caio Rubens (`Crubensf`):** Documentação (Requisitos e Classes), Design System e Frontend inicial das Telas Públicas, Autenticação e Admin.

### O que falar
> "Definimos os papéis já na Issue #1 e ajustamos a distribuição ao longo das entregas para garantir que cada módulo tivesse responsáveis claros tanto na interface quanto na API."

---

## Slide 4: Nosso Fluxo de Trabalho no GitHub & Arquitetura Integrada

### Como estruturar as informações no slide
* **Layout centrado no diagrama visual (`diagrama-fluxo-desenvolvimento.svg`):**
  * **Cabeçalho curto:** Título do slide + subtítulo resumindo o processo (`Issue → Branch → Testes → PR → Merge`).
  * **Área principal (80% do slide):** Inserir o SVG [`docs/diagrama-fluxo-desenvolvimento.svg`](diagrama-fluxo-desenvolvimento.svg) centralizado. Ele já organiza visualmente em duas faixas: na parte superior, os 5 passos do fluxo no GitHub; na parte inferior, os 4 módulos do sistema conectados e a barra de stack tecnológica.
  * **Dica de leitura:** Não repita textos longos fora do diagrama — deixe os 4 pontos abaixo apenas como apoio caso queira reforçar em barra lateral ou notas.

### Texto do Slide
1. **Planejamento:** Abertura de Issues com labels (`FrontEnd`, `BackEnd`, `Reunião de alinhamento`) e responsáveis.
2. **Isolamento:** Criação de branches por tarefa (`feature/35-...`, `fix/whatsapp-...`, `test/...`).
3. **Integração:** Entrega via Pull Requests (44 PRs mergeados na `main`).
4. **Qualidade:** 420 testes automatizados (`256` no backend + `164` no frontend) e reuniões de alinhamento (`#38`).

### O que falar
> "Todo o desenvolvimento seguiu o fluxo Issue → Branch → Pull Request → Merge na `main`. Isso garantiu rastreabilidade completa de cada funcionalidade entregue e permitiu integrar os quatro módulos do sistema — Público, Consumidor, Lojista e Administrador — sobre a mesma base FastAPI e Supabase."

---

## Slide 5: Visão Geral da Evolução — Linha do Tempo

### Como estruturar as informações no slide
* **Layout de panorama cronológico (`linha-do-tempo-desenvolvimento.svg`):**
  * **Topo:** Título + faixa temporal (`10/09/2026 – 30/11/2026 • 5 Fases • 12 Semanas`).
  * **Área principal:** Inserir o SVG [`docs/linha-do-tempo-desenvolvimento.svg`](linha-do-tempo-desenvolvimento.svg) em tela cheia. Ele alterna os marcos acima e abaixo da linha central para equilibrar a densidade visual.
  * **Função na apresentação:** Serve como slide de transição entre a visão estrutural do projeto e o detalhamento cronológico das entregas nos Slides 6 a 9.

### Texto do Slide
* **Período:** `10/09/2026` a `30/11/2026` (~12 semanas de projeto).
* **5 Macro-Fases:**
  1. **Concepção & Design** (10/09 – 25/09)
  2. **Fundação Técnica** (24/09 – 03/10)
  3. **APIs & Integrações** (05/10 – 18/10)
  4. **Lojista, Segurança & Catálogo Real** (24/10 – 08/11)
  5. **Ciclo Ponta a Ponta & Entrega Final** (09/11 – 30/11)

### O que falar
> "Ao longo de 11 semanas, dividimos o desenvolvimento em cinco fases incrementais: começamos pela modelagem e prototipagem, erguemos as telas e o banco base, integramos as APIs principais, reforçamos a segurança com testes e upload real, e fechamos o ciclo completo de compra, contestação e avaliação."

---

## Slide 6: Fases 1 e 2 — Planejamento, Modelagem e Fundação (Setembro)

### Como estruturar as informações no slide
* **Layout em 2 blocos paralelos (comparação cronológica):**
  * **Bloco Esquerdo — Fase 1 (10/09 – 25/09):** Agrupar os artefatos de concepção (Documentação, Modelagem de BD e Prototipagem) com suas referências de Issues (`#5`, `#13`–`#18`).
  * **Bloco Direito — Fase 2 (24/09 – 03/10):** Agrupar as primeiras entregas de código em 3 tópicos (Backend Admin, Frontend Público/Admin e Interfaces do Consumidor) com destaque para os PRs `#24` e `#25`.
  * **Conexão visual:** Uma seta simples entre o Bloco 1 e o Bloco 2 mostrando a passagem da *especificação* para o *código inicial*.

### Texto do Slide
* **Semana 1–2 (10/09 – 25/09):** Requisitos, Casos de Uso, Diagrama de Classes, Modelagem Relacional (`#5`, `#18`) e Prototipagem das telas (`#13`–`#16`).
* **Semana 3 (24/09 – 03/10):**
  * Estrutura inicial do Backend Admin + Supabase (`PR #24`).
  * Implementação das Telas Públicas, Login/Cadastro e Painel Admin (`PR #25`).
  * Construção das interfaces do Consumidor (`#20`).

### O que falar
> "Em setembro focamos em documentar o sistema, validar o modelo relacional no Supabase e erguer a base visual completa das telas públicas, do administrador e do consumidor."

---

## Slide 7: Fase 3 — Construção das APIs e Integrações (Início/Meio de Outubro)

### Como estruturar as informações no slide
* **Layout com faixa superior de marco + 3 colunas por perfil:**
  * **Faixa Superior (Destaque):** Card horizontal para a **Reunião de Alinhamento (`#38` - 07/10)**, explicando que ela foi o ponto de partida para conectar front e back.
  * **3 Colunas Abaixo (1 por módulo):**
    * Coluna 1: **Consumidor** (Auth, Perfil, Favoritos, Avaliações, Pontos)
    * Coluna 2: **Admin** (Dashboard, Usuários, Categorias, Moderação)
    * Coluna 3: **Lojista** (Interfaces de Loja, Listagem e Produtos)
  * Essa divisão mostra ao professor que as três frentes evoluíram em paralelo.

### Texto do Slide
* **Reunião de Alinhamento (`#38` - 07/10):** Levantamento do estado das APIs para conectar o Frontend ao Backend real.
* **Consumidor:** Autenticação Supabase (`PR #48`), Perfil, Favoritos, Logout, Avaliações com Fotos e Sistema de Pontos (`PRs #46`, `#52`–`#54`, `#59`–`#71`).
* **Admin:** Integração do Dashboard, Gestão de Usuários, Categorias e Moderação (`PRs #56`, `#58`).
* **Lojista:** Implementação das interfaces de Loja, Listagem e Cadastro de Produtos (`PRs #49`–`#51`).

### O que falar
> "Na primeira quinzena de outubro fizemos um alinhamento geral e conectamos os painéis do Consumidor e do Administrador à API FastAPI, enquanto as telas do Lojista eram construídas."

---

## Slide 8: Fase 4 — Backend do Lojista, Segurança e Catálogo Real (Fim de Outubro – 08/11)

### Como estruturar as informações no slide
* **Layout em 3 pilares verticais (ou 3 faixas horizontais de evolução técnica):**
  * **Pilar 1 — Qualidade & Segurança:** Validações de visualizações + 12 testes automatizados (`PRs #87, #88`).
  * **Pilar 2 — Backend & Upload do Lojista:** Aprovação de loja, CRUD completo e fotos no Storage (`PRs #89, #93, #94, #103`).
  * **Pilar 3 — Catálogo Real:** Troca dos dados mockados pela API real do Supabase (`PRs #95, #97–#100`).
  * **Destaque visual:** Use um selo ou cor de destaque no Pilar 3 para mostrar o marco em que o sistema deixou de usar dados simulados.

### Texto do Slide
* **Qualidade & Segurança:** Correção de validações e criação de testes automatizados de visualizações (`PRs #87`, `#88`).
* **Backend & Upload do Lojista:** Gestão/aprovação de loja, CRUD completo de produtos e upload de fotos no Storage (`PRs #89`, `#93`, `#94`, `#103`).
* **Catálogo Real:** Substituição de dados mockados pelo catálogo real do Supabase para o consumidor (`PRs #95`, `#97`–`#100`).

### O que falar
> "Entre o fim de outubro e início de novembro, eliminamos os dados de demonstração estáticos, colocamos o backend do lojista com upload real de imagens no ar e reforçamos a segurança com testes automatizados."

---

## Slide 9: Fase 5 — Fluxo Ponta a Ponta e Entrega Final (09/11 – 30/11)

### Como estruturar as informações no slide
* **Layout em fluxo sequencial (5 etapas conectadas da esquerda para a direita ou em escada) + rodapé de fechamento:**
  * Mostre o ciclo de confiança como **5 passos numerados ligados por setas**:
    1. **Consumidor:** Registra Intenção de Contato → WhatsApp (`PR #114`, `#116`)
    2. **Lojista:** Confirma ou não reconhece a venda (`PR #115`) + acompanha reviews (`PR #104`)
    3. **Consumidor:** Contesta compra com comprovante (`PR #117`)
    4. **Administrador:** Analisa e decide a contestação (`PR #118`) + analisa catálogo real das lojas (`PRs #123–#124`)
    5. **Sistema:** Libera avaliação e pontos apenas para compras elegíveis (`PR #120`)
  * **Rodapé do slide (Fechamento Final):** Destacar a finalização 100% do Painel do Lojista (`#125` / `PR #126`: categoria persistida, upload de logo, galeria de fotos e dashboard de métricas) e a revisão geral do backend (`#119`).

### Texto do Slide
* **Fechamento do Ciclo de Compra e Confiança:**
  * Consumidor clica em contato → registra **Intenção de Contato** antes de abrir o WhatsApp (`PR #114`, `#116`).
  * Lojista visualiza o painel e **confirma ou não reconhece** a compra (`PR #115`) + acompanha avaliações (`PR #104`).
  * Consumidor pode **contestar compra** com comprovante (`PR #117`) e Administrador **analisa a contestação** (`PR #118`).
  * Avaliação restrita a **compras elegíveis** (`PR #120`).
* **Refinamentos Finais (30/11):**
  * Exibição de tamanhos no catálogo (`PR #122`) e análise de catálogo das lojas pelo Admin (`#121`, `PRs #123–#124`).
  * Integração 100% do Painel do Lojista: categoria da loja, upload de logo, galeria de fotos e **Dashboard de Métricas / Visão Geral** (`#125`, `PR #126`).
  * Revisão geral do backend (`#119`) e suíte com **420 testes automatizados**.

### O que falar
> "Na reta final, fechamos a regra de negócio mais importante do MiniMall: garantir que avaliações e pontos venham de compras reais, integrando consumidor, lojista e administrador em um ciclo auditável."

---

## Slide 10: Desafios, Lições Aprendidas e Conclusão

### Como estruturar as informações no slide
* **Layout em 2 colunas + faixa de fechamento na base:**
  * **Coluna Esquerda — Desafios Superados:** 4 bullets curtos (multi-perfis, Storage, normalização de WhatsApp e auditoria sem checkout interno).
  * **Coluna Direita — Lições Aprendidas:** 3 bullets curtos (contratos de API, testes contra regressões e gestão via Issues/PRs).
  * **Faixa Inferior (Conclusão):** Frase-síntese de encerramento em destaque (`Plataforma funcional, desacoplada, testada e documentada de ponta a ponta`).

### Texto do Slide
* **Desafios Superados:** Integração de múltiplos perfis (Consumidor, Lojista, Admin), upload de imagens com Supabase Storage, normalização de contato WhatsApp e validação de compras sem checkout interno.
* **Lições Aprendidas:** Importância de contratos de API claros, testes automatizados para evitar regressões e comunicação constante via Issues e PRs.
* **Resultado:** Plataforma funcional, desacoplada, testada e documentada de ponta a ponta.

### O que falar
> "O maior aprendizado foi gerenciar um projeto real em equipe com front, back e banco integrados. Mesmo sem pagamento dentro da plataforma, conseguimos resolver a validação de compras e entregas usando intenções de contato, confirmações e moderação."
