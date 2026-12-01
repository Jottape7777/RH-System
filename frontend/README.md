# RH System — Gestão de Pessoas e Folha de Pagamento CLT

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.x-000000?style=for-the-badge&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

Sistema full-stack completo de **Recursos Humanos e Departamento Pessoal**, desenvolvido para gerenciar todo o ciclo de vida do colaborador — desde a estruturação de departamentos e cargos até admissão CLT, trilha de auditoria salarial, controle de férias/ausências, desligamento e motor de cálculo de folha de pagamento conforme as regras trabalhistas vigentes em **2026**.

---

## Principais Funcionalidades e Regras de Negócio

### 1. Autenticação, Segurança e Controle de Acesso (RBAC)
* **Autenticação Stateless via JWT** com senhas criptografadas utilizando `bcrypt`.
* **Bootstrap do Primeiro Administrador:** endpoint dedicado (`POST /auth/register`) que libera o cadastro inicial do perfil `ADMIN_RH` exclusivamente quando a base de usuários está vazia.
* **Três Níveis de Permissão:**
  * `ADMIN_RH`: acesso irrestrito a cadastros, aprovações, processamento de folha e desligamentos.
  * `GESTOR`: visualização restrita aos colaboradores, ausências e holerites da própria equipe.
  * `COLABORADOR`: portal de autoatendimento para consulta do próprio cadastro, solicitação de ausências e visualização/impressão de holerites.

### 2. Estrutura Organizacional
* Gestão completa de **Departamentos** (com códigos de centro de custo) e **Cargos** (`JUNIOR`, `PLENO`, `SENIOR`, `GESTAO`).
* **Trava Legal de Salário Mínimo:** bloqueio automático no back-end para qualquer cargo ou remuneração inferior ao Salário Mínimo Nacional vigente (**R$ 1.621,00**).
* Inativação lógica (*soft delete*) com verificação de vínculos ativos.

### 3. Gestão de Colaboradores e Auditoria
* **Admissão Completa (`CLT`, `ESTAGIO`, `PJ`):** registro de matrícula, CTPS, PIS/PASEP, dependentes para IRRF, opção de Vale-Transporte e criação transacional de acesso ao portal.
* **Validação Matemática de CPF (Módulo 11):** verificação oficial dos dígitos verificadores tanto no front-end quanto no back-end (compatível com geradores de teste como o 4Devs).
* **Promoções e Reajustes:** atualização de cargo/salário respeitando o piso do novo cargo e gravando trilha imutável na tabela `historico_movimentacoes` com identificação do usuário responsável.
* **Desligamento Contratual:** validação de data de saída posterior à admissão, atualização de status para `DESLIGADO` e revogação imediata do login do colaborador.

### 4. Férias e Ausências
* Fluxo completo de solicitação (`FERIAS`, `ATESTADO`, `LICENCA`) e avaliação (`PENDENTE` → `APROVADO` / `REJEITADO`).
* **Prevenção de Conflitos:** bloqueio automático de períodos sobrepostos para o mesmo colaborador.

### 5. Motor de Folha de Pagamento CLT (2026)
* **Processamento Individual e em Lote:** geração automática da folha mensal para todos os colaboradores ativos, ignorando duplicidades na mesma competência (`YYYY-MM`).
* **Cálculo Trabalhista Dinâmico (via `tabelas_tributarias`):**
  * **INSS Progressivo:** cálculo por faixas salariais com parcela a deduzir e respeito ao teto previdenciário.
  * **IRRF:** dedução automática do INSS retido e abatimento por número de dependentes cadastrados.
  * **Vale-Transporte:** desconto legal de **6%** sobre o salário-base contratual para optantes.
  * **FGTS Patronal:** cálculo de **8%** sobre os proventos registrado como encargo da empresa (sem descontar do líquido).
  * **Diferenciação por Regime:** retenções trabalhistas aplicadas exclusivamente a contratos `CLT`.
* **Máquina de Estados e Imutabilidade:** transição controlada (`RASCUNHO` → `FECHADA` → `PAGA`), impedindo recálculos ou alterações após o fechamento do holerite.
* **Demonstrativo de Pagamento (Holerite):** visualização analítica de eventos com suporte à impressão/exportação em PDF.

---

## Arquitetura do Projeto

O projeto adota separação clara de responsabilidades em camadas, isolando regras de negócio, acesso a dados e interface do usuário:

```text
rh-system/
├── backend/
│   ├── src/
│   │   ├── config/          # Conexão MySQL (pool e helper transacional withTransaction)
│   │   ├── controllers/     # Validação de entrada HTTP e padronização de respostas
│   │   ├── errors/          # Classe AppError e tratamento global de exceções
│   │   ├── middlewares/     # Verificação JWT e autorização por perfil (RBAC)
│   │   ├── models/          # Interfaces e DTOs de domínio
│   │   ├── repositories/    # Camada de persistência SQL isolada
│   │   ├── routes/          # Definição modular dos endpoints REST (/api/v1)
│   │   ├── services/        # Regras de negócio, Módulo 11 e motor CLT
│   │   ├── utils/           # Utilitários (validador de CPF)
│   │   └── server.ts        # Inicialização do servidor Express
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── components/      # Layout responsivo com Sidebar controlada por RBAC
    │   ├── contexts/        # AuthContext (gerenciamento de sessão JWT e logout)
    │   ├── pages/           # Login, Dashboard, Estrutura, Colaboradores, Ferias e Folha
    │   ├── services/        # Cliente HTTP centralizado com injeção de Bearer Token
    │   ├── types/           # Tipagens TypeScript espelhando os contratos da API
    │   ├── utils/           # Formatadores BRL, datas, máscaras e validação de CPF
    │   ├── App.tsx
    │   └── main.tsx
    └── package.json
```

---

## Modelo de Dados (MySQL)

O banco relacional `rh_system` é estruturado em **8 tabelas**:

1. `departamentos` — Unidades organizacionais e centros de custo.
2. `cargos` — Cargos, níveis hierárquicos e pisos salariais.
3. `colaboradores` — Cadastro trabalhista completo, vínculos organizacionais e parâmetros CLT.
4. `usuarios` — Credenciais de autenticação, hash de senha e papel RBAC.
5. `historico_movimentacoes` — Auditoria de alterações de cargo e salário.
6. `ferias_ausencias` — Solicitações, períodos e histórico de aprovações.
7. `tabelas_tributarias` — Parâmetros parametrizáveis de Salário Mínimo, INSS, IRRF, VT e FGTS (carga 2026).
8. `folha_pagamento` — Cabeçalho e eventos calculados de cada holerite por competência.

---

## Endpoints Principais da API (`/api/v1`)

| Módulo | Método | Rota | Acesso | Descrição |
| :--- | :---: | :--- | :--- | :--- |
| **Health** | `GET` | `/health` | Público | Verifica status da API e conexão com MySQL |
| **Auth** | `POST` | `/auth/register` | Público* | Cria o primeiro `ADMIN_RH` (apenas base vazia) |
| **Auth** | `POST` | `/auth/login` | Público | Autentica usuário e retorna token JWT |
| **Auth** | `GET` | `/auth/me` | Autenticado | Retorna dados da sessão atual |
| **Departamentos** | `GET` / `POST` | `/departamentos` | Autenticado / `ADMIN_RH` | Lista ou cadastra departamentos |
| **Departamentos** | `PUT` / `DELETE` | `/departamentos/:id` | `ADMIN_RH` | Atualiza ou inativa departamento |
| **Cargos** | `GET` / `POST` | `/cargos` | Autenticado / `ADMIN_RH` | Lista ou cadastra cargos (valida piso mínimo) |
| **Cargos** | `PUT` / `DELETE` | `/cargos/:id` | `ADMIN_RH` | Atualiza ou inativa cargo |
| **Colaboradores** | `GET` / `POST` | `/colaboradores` | Autenticado / `ADMIN_RH` | Lista (escopo RBAC) ou admite colaborador |
| **Colaboradores** | `PUT` | `/colaboradores/:id` | `ADMIN_RH` | Atualiza dados cadastrais |
| **Colaboradores** | `POST` | `/colaboradores/:id/movimentacoes` | `ADMIN_RH` | Registra promoção/reajuste com auditoria |
| **Colaboradores** | `GET` | `/colaboradores/:id/historico` | Autenticado | Consulta histórico de movimentações |
| **Colaboradores** | `PATCH` | `/colaboradores/:id/desligar` | `ADMIN_RH` | Efetiva demissão e bloqueia login |
| **Férias** | `GET` / `POST` | `/ferias-ausencias` | Autenticado | Lista ou registra solicitação de ausência |
| **Férias** | `PATCH` | `/ferias-ausencias/:id/avaliar` | `ADMIN_RH` | Aprova ou rejeita solicitação |
| **Folha** | `GET` / `GET /:id` | `/folha-pagamento` | Autenticado | Lista ou detalha holerites (escopo RBAC) |
| **Folha** | `POST` | `/folha-pagamento/gerar` | `ADMIN_RH` | Gera ou recalcula holerite individual em rascunho |
| **Folha** | `POST` | `/folha-pagamento/gerar-lote` | `ADMIN_RH` | Processa folha mensal para todos os ativos |
| **Folha** | `PATCH` | `/folha-pagamento/:id/status` | `ADMIN_RH` | Avança status (`FECHADA` → `PAGA`) |

---

## Como Executar Localmente

### Pré-requisitos
* **Node.js** 20+
* **MySQL** 8.0+

### 1. Configurar o Banco de Dados
Crie o banco `rh_system` no MySQL Workbench (ou terminal MySQL) e execute o script DDL/DML contendo a criação das 8 tabelas e a carga inicial das tabelas tributárias de 2026.

### 2. Configurar e Iniciar o Back-end
```bash
cd backend
npm install
```

Crie um arquivo `.env` na raiz da pasta `backend/` com base nas variáveis abaixo:
```env
PORT=3333
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=sua_senha_mysql
DB_NAME=rh_system
JWT_SECRET=sua_chave_secreta_jwt
JWT_EXPIRES_IN=8h
```

Inicie o servidor em modo de desenvolvimento:
```bash
npm run dev
```
> A API estará disponível em `http://localhost:3333/api/v1`.

### 3. Configurar e Iniciar o Front-end
Em outro terminal:
```bash
cd frontend
npm install
npm run dev
```
> Acesse a aplicação no navegador pelo endereço exibido pelo Vite (geralmente `http://localhost:5173`) e utilize a aba **Primeiro Acesso** na tela de login para criar o administrador inicial.

---

## Autor

Desenvolvido por **João Pedro Santos Oliveira**  
GitHub: [github.com/Jottape7777](https://github.com/Jottape7777)