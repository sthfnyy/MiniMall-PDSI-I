# MiniMall

Sistema desenvolvido para a disciplina de **PDSI-I**, com o objetivo de aproximar consumidores e pequenos lojistas por meio de um catálogo digital de lojas e produtos, utilizando o WhatsApp como canal de contato e criando mecanismos para registrar e validar a relação entre intenção de compra, confirmação e avaliação.

O projeto evoluiu de uma vitrine digital com contato via WhatsApp para um sistema capaz de registrar **intenções de compra**, permitir a **confirmação pelo lojista**, tratar **compras não reconhecidas por meio de contestação** e vincular **avaliações a compras validadas**.

---

## 📌 Visão geral

O MiniMall possui três perfis principais:

- **Consumidor:** pesquisa lojas e produtos, favoritar produtos, entra em contato com lojas, acompanha suas intenções de compra, contesta compras não reconhecidas e avalia compras validadas.
- **Lojista:** administra sua loja e seus produtos, acompanha intenções de compra e confirma ou não reconhece compras.
- **Administrador:** acompanha e analisa contestações realizadas pelos consumidores.

O sistema não realiza o pagamento diretamente. O contato comercial acontece pelo WhatsApp da loja.

O MiniMall registra esse contato como uma **intenção de compra**, permitindo acompanhar o processo posteriormente.

---

## 🎯 Problema

Pequenos lojistas nem sempre possuem estrutura para manter um e-commerce completo, enquanto consumidores precisam encontrar produtos e lojas de maneira centralizada.

Além disso, quando a negociação ocorre fora da plataforma, surge uma dificuldade:

> **Como o sistema sabe que uma compra realmente aconteceu?**

Essa questão é importante principalmente para o sistema de avaliações e pontos.

Uma avaliação sem qualquer vínculo com uma compra poderia ser utilizada para manipular a reputação de uma loja.

O MiniMall resolve esse problema criando um fluxo de validação da compra.

---

## 💡 Solução

O fluxo principal funciona da seguinte forma:

```text
Consumidor
    ↓
Produto
    ↓
Contato com a loja
    ↓
Intenção de compra
    ↓
Código MM-XXXX
    ↓
Lojista
    ↓
Confirmação da compra
    ↓
Avaliação vinculada à compra
```

Quando o consumidor entra em contato pelo WhatsApp, o MiniMall registra uma intenção de compra antes de abrir o WhatsApp.

A intenção recebe um código no formato:

```text
MM-XXXX
```

Esse código permite identificar a intenção posteriormente.

---

## 🔄 Fluxo de compra

### 1. Consumidor inicia o contato

Na página do produto, o consumidor seleciona:

**Conversar pelo WhatsApp**

Antes de abrir o WhatsApp, o sistema registra a intenção de compra.

A mensagem enviada à loja contém informações como:

- produto;
- preço;
- código da intenção;
- link do produto.

O WhatsApp somente é aberto após o registro bem-sucedido da intenção.

---

### 2. Lojista analisa a intenção

O lojista pode visualizar as intenções relacionadas à sua loja.

Ele pode:

- confirmar a compra;
- informar que não reconhece a compra.

---

### 3. Compra confirmada

Quando o lojista confirma a compra, o consumidor passa a ter uma compra validada.

Essa compra pode posteriormente ser utilizada para realizar uma avaliação.

---

## ⚠️ Contestação de compra

Caso o lojista informe que não reconhece uma compra, o consumidor pode contestar a decisão.

O fluxo é:

```text
Lojista não reconhece
        ↓
Consumidor contesta
        ↓
Motivo da contestação
        ↓
Envio de evidências
        ↓
Administrador analisa
        ↓
Aprovada / Reprovada
```

As evidências são armazenadas em um bucket privado.

São aceitos arquivos:

- JPEG;
- PNG;
- WebP.

Cada arquivo possui limite de tamanho e as extensões, MIME types e assinatura real do arquivo são validados.

---

## 🛡️ Análise administrativa

O administrador possui uma área específica para análise das contestações.

Ele pode:

- visualizar contestações;
- consultar informações da intenção;
- visualizar evidências;
- aprovar uma contestação;
- reprovar uma contestação;
- registrar uma observação na reprovação.

As decisões administrativas são protegidas contra alterações posteriores.

---

## ⭐ Avaliações

As avaliações são vinculadas a uma **intenção de compra elegível**.

Atualmente, uma avaliação pode ser criada quando existe uma compra validada, por exemplo:

```text
compra_confirmada
```

ou:

```text
compra não reconhecida
        +
contestação aprovada
```

Uma intenção não pode receber múltiplas avaliações.

Isso permite que o mesmo consumidor avalie compras diferentes realizadas na mesma loja.

Exemplo:

```text
Loja A

Produto 1 → Compra 1 → Avaliação 1
Produto 2 → Compra 2 → Avaliação 2
```

Dessa forma, a avaliação deixa de representar apenas uma opinião genérica sobre a loja e passa a estar relacionada a uma experiência de compra específica.

---

## 📷 Fotos nas avaliações

O consumidor pode adicionar fotos à avaliação.

São permitidas até três evidências fotográficas, respeitando as validações de:

- tipo do arquivo;
- extensão;
- conteúdo real;
- tamanho máximo.

As fotos podem ser selecionadas e visualizadas antes da publicação da avaliação.

---

## 🏆 Sistema de pontos

O MiniMall possui um sistema de pontos associado às avaliações.

A pontuação é vinculada à avaliação e possui mecanismos de idempotência para evitar que a mesma avaliação gere pontuação repetidamente.

O sistema atualmente concentra os pontos principalmente na validação das avaliações.

Funcionalidades futuras, como resgate de pontos e outras formas de bonificação, podem ser adicionadas posteriormente.

---

# 👥 Perfis do sistema

## Consumidor

O consumidor pode:

- acessar sua conta;
- navegar pelo catálogo;
- consultar lojas;
- consultar produtos;
- favoritar produtos;
- entrar em contato com lojas;
- registrar intenções de compra;
- acompanhar suas intenções;
- visualizar o resultado da confirmação;
- contestar compras não reconhecidas;
- enviar evidências;
- avaliar compras elegíveis;
- adicionar fotos às avaliações;
- acompanhar seus pontos.

---

## 🏪 Lojista

O lojista pode:

- administrar sua loja;
- cadastrar e gerenciar produtos;
- consultar suas intenções de compra;
- confirmar compras;
- informar compras não reconhecidas;
- acompanhar avaliações relacionadas à loja.

---

## 🔐 Administrador

O administrador pode:

- acessar a área administrativa;
- consultar contestações;
- visualizar detalhes das contestações;
- acessar evidências de forma protegida;
- aprovar contestações;
- reprovar contestações;
- registrar observações administrativas.

---

# 🏗️ Arquitetura

O projeto utiliza uma arquitetura separada entre frontend, backend, banco de dados e armazenamento de arquivos.

```text
┌──────────────────────┐
│       Frontend       │
│    React + Vite      │
└──────────┬───────────┘
           │
           │ HTTP + JWT
           ▼
┌──────────────────────┐
│       Backend        │
│       FastAPI        │
└──────────┬───────────┘
           │
     ┌─────┴───────────┐
     ▼                 ▼
┌─────────────┐  ┌───────────────┐
│ PostgreSQL  │  │    Storage    │
│ / Supabase  │  │    Supabase   │
└─────────────┘  └───────────────┘
```

---

# 🛠️ Tecnologias

## Frontend

- React
- Vite
- Tailwind CSS
- JavaScript

## Backend

- Python
- FastAPI
- SQLAlchemy
- Pydantic

## Banco e serviços

- PostgreSQL
- Supabase
- Supabase Auth
- Supabase Storage

## Autenticação

A autenticação utiliza o Supabase Auth.

O frontend utiliza o token JWT para realizar chamadas autenticadas ao backend.

O backend utiliza o JWT para determinar a identidade e o papel do usuário.

---

# 🔐 Segurança

A segurança é aplicada em diferentes camadas.

### Autenticação

Os usuários são identificados por meio do JWT.

O backend não utiliza identificadores enviados pelo frontend como fonte de verdade para determinar a identidade do usuário.

### Autorização

Os endpoints são protegidos de acordo com o papel do usuário:

```text
Consumidor
Lojista
Administrador
```

Cada perfil possui acesso somente às operações correspondentes.

### Row Level Security

O banco utiliza **RLS (Row Level Security)** para reforçar o isolamento dos dados.

Por exemplo, um consumidor não deve conseguir acessar intenções ou contestações pertencentes a outro consumidor.

### Uploads

Arquivos enviados ao sistema são validados por:

- extensão;
- MIME type;
- assinatura real do arquivo;
- tamanho máximo.

As evidências de contestação ficam em bucket privado.

---

# 🗄️ Banco de dados

Entre as principais entidades relacionadas ao fluxo de compra estão:

```text
profiles
   │
   ├── lojas
   │      │
   │      └── produtos
   │
   └── intencoes_compra
             │
             └── contestacoes_compra
                       │
                       └── evidencias
```

As avaliações possuem relacionamento com a intenção de compra:

```text
intencao_compra
       │
       ▼
   avaliacao
       │
       ├── fotos
       │
       └── pontos
```

O banco também utiliza:

- chaves estrangeiras;
- índices;
- índices únicos;
- triggers;
- RLS;
- constraints;
- migrations.

---

# 🔄 Evolução do projeto

O desenvolvimento foi realizado de forma incremental.

Cada funcionalidade foi trabalhada por meio de Issues e branches específicas.

O fluxo de desenvolvimento utilizado foi:

```text
Issue
  ↓
Branch
  ↓
Implementação
  ↓
Testes
  ↓
Validação manual
  ↓
Pull Request
  ↓
Review
  ↓
Merge
```

Essa organização permitiu desenvolver funcionalidades isoladamente e posteriormente integrá-las à `main`.

---

# 🧪 Testes

O projeto possui testes automatizados para frontend e backend.

Entre os cenários testados estão:

- autenticação;
- autorização;
- regras de negócio;
- intenções de compra;
- confirmação de compra;
- contestação;
- avaliações;
- uploads;
- isolamento entre usuários;
- concorrência;
- duplicidade;
- validação de dados.

Também são realizados:

- testes específicos por funcionalidade;
- suíte completa;
- build do frontend;
- validação manual;
- `git diff --check`.

Os números exatos de testes podem variar conforme a evolução do projeto.

---

# 📁 Estrutura do projeto

De forma simplificada:

```text
MiniMall-PDSI-I/
│
├── backend/
│   ├── controllers/
│   ├── database/
│   │   └── migrations/
│   ├── models/
│   ├── services/
│   ├── tests/
│   └── main.py
│
├── frontend/
│   ├── services/
│   ├── tests/
│   ├── views/
│   ├── App.jsx
│   └── ...
│
└── README.md
```

---

# 🚀 Execução

## Backend

Entre na pasta do projeto e ative o ambiente virtual:

```bash
python -m venv venv
```

Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Instale as dependências:

```bash
pip install -r requirements.txt
```

Execute o backend conforme a configuração definida no projeto.

---

## Frontend

Entre na pasta:

```bash
cd frontend
```

Instale as dependências:

```bash
npm install
```

Execute em desenvolvimento:

```bash
npm run dev
```

O Vite disponibilizará a aplicação no endereço indicado pelo terminal.

---

# 🧪 Executando os testes

## Backend

Execute a suíte de testes do backend conforme a configuração do projeto.

Exemplo:

```bash
pytest
```

## Frontend

Na pasta `frontend`:

```bash
npm test
```

Para gerar o build:

```bash
npm run build
```

---

# 📌 Principais fluxos

## Fluxo de compra

```text
Consumidor
   ↓
Produto
   ↓
WhatsApp
   ↓
Intenção MM-XXXX
   ↓
Lojista
   ↓
Compra confirmada
   ↓
Avaliação
```

## Fluxo de contestação

```text
Lojista
   ↓
Compra não reconhecida
   ↓
Consumidor
   ↓
Contestação + evidências
   ↓
Administrador
   ↓
Aprovação / Reprovação
```

## Fluxo de avaliação

```text
Compra elegível
      ↓
Avaliar compra
      ↓
Nota + comentário + fotos
      ↓
Avaliação publicada
      ↓
Pontuação
```

---

# 📈 Próximas evoluções

Entre as possíveis evoluções do sistema estão:

- resgate de pontos;
- notificações;
- novas formas de bonificação;
- melhorias no catálogo público;
- evolução da organização do frontend;
- automação de CI;
- expansão dos testes de integração;
- melhorias na experiência de uso.

Essas funcionalidades não fazem parte do fluxo principal atualmente entregue.

---

# 🎓 Projeto acadêmico

Projeto desenvolvido para a disciplina:

**PDSI-I**

O desenvolvimento foi realizado de forma colaborativa, utilizando controle de versão, Issues, branches, Pull Requests, testes automatizados e validações manuais.

---

# 👥 Equipe

Projeto desenvolvido pela equipe do MiniMall.

As responsabilidades individuais e contribuições podem ser consultadas no histórico de Issues, branches, commits e Pull Requests do repositório.

Caio -- Tela Visitante.
Eurikelly -- Tela Lojista.
Rober -- Tela Administrador.
Sthefany -- Tela Consumidor. 

---

# 🔗 Repositório

**GitHub:**

https://github.com/sthfnyy/MiniMall-PDSI-I

**GitHub Projects**

https://github.com/users/sthfnyy/projects/2

---

# 📄 Observação

Este README descreve o estado atual do projeto e pode ser atualizado conforme novas funcionalidades forem implementadas.
