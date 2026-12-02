# RH System — Gestão de Recursos Humanos e Folha de Pagamento CLT

Aplicação Full-Stack para gestão de departamento pessoal e folha de pagamento, desenvolvida com foco em regras reais da legislação trabalhista brasileira (**CLT**), integridade relacional e arquitetura em camadas.

---

## Principais Funcionalidades

- **Autenticação e Controle de Acesso (RBAC):** Login com **JWT**, senhas criptografadas com **bcrypt** e permissões separadas por perfil (`ADMIN_RH`, `GESTOR` e `COLABORADOR`).
- **Estrutura Organizacional:** Cadastro e gerenciamento de departamentos (com centro de custo único) e cargos com níveis hierárquicos e pisos salariais.
- **Ciclo de Vida do Colaborador:**
  - Admissão com validação matemática dos dígitos verificadores do **CPF**, registro de **CTPS**, **PIS/PASEP**, dependentes de IRRF e opção de Vale-Transporte;
  - Promoções e reajustes salariais vinculados ao piso do cargo, gerando trilha de auditoria automática (`historico_movimentacoes`);
  - Desligamento contratual com revogação imediata do acesso ao sistema.
- **Férias e Ausências:** Solicitação de férias, atestados e licenças com validação contra sobreposição de datas e fluxo de aprovação pelo RH.
- **Motor de Folha de Pagamento CLT:**
  - Processamento individual ou em lote por competência (`AAAA-MM`);
  - Cálculo de **INSS progressivo**, **IRRF** (com dedução por dependentes), **Vale-Transporte (6%)** e **FGTS patronal (8%)**;
  - Fluxo de estados do holerite (`RASCUNHO` → `FECHADA` → `PAGA`) e demonstrativo analítico pronto para impressão.
- **Interface Moderna:** Alternância entre **Modo Claro** e **Modo Escuro** com persistência no navegador.

---

## Tecnologias Utilizadas

- **Back-end:** Node.js, Express, TypeScript, MySQL (`mysql2`), JSON Web Token (`jsonwebtoken`), `bcrypt`
- **Front-end:** React, TypeScript, Vite, Tailwind CSS

---

## Arquitetura do Projeto

O back-end segue o padrão em camadas, mantendo as queries SQL isoladas das regras de negócio:

```text
rh-system/
├── backend/
│   └── src/
│       ├── config/         # Conexão com MySQL e variáveis de ambiente
│       ├── controllers/    # Tratamento de requisições e respostas HTTP
│       ├── middlewares/    # Autenticação JWT, RBAC e tratamento global de erros
│       ├── repositories/   # Queries SQL parametrizadas (isoladas)
│       ├── routes/         # Definição das rotas da API REST
│       ├── services/       # Regras de negócio, validações CLT e cálculos da folha
│       └── types/          # Tipagens TypeScript
└── frontend/
    └── src/
        ├── components/     # Layout, navegação e alternador de tema
        ├── contexts/       # AuthContext e ThemeContext
        ├── pages/          # Login, Dashboard, Estrutura, Colaboradores, Férias e Folha
        ├── services/       # Cliente HTTP centralizado
        ├── types/          # Interfaces espelhadas com a API
        └── utils/          # Formatadores de CPF, moeda, datas e validações
```

---

## Configuração do Banco de Dados (MySQL)

Execute o script SQL abaixo no **MySQL Workbench** (ou via CLI do MySQL) para criar o banco de dados, todas as tabelas, chaves estrangeiras e os registros iniciais de departamentos e cargos:

```sql
CREATE DATABASE IF NOT EXISTS rh_system
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE rh_system;

-- 1. Usuários de acesso ao sistema
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN_RH', 'GESTOR', 'COLABORADOR') NOT NULL DEFAULT 'COLABORADOR',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Departamentos e centros de custo
CREATE TABLE IF NOT EXISTS departamentos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  centro_custo VARCHAR(20) NOT NULL UNIQUE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Cargos e pisos salariais
CREATE TABLE IF NOT EXISTS cargos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(100) NOT NULL,
  nivel ENUM('JUNIOR', 'PLENO', 'SENIOR', 'GESTAO') NOT NULL,
  salario_base DECIMAL(10, 2) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. Colaboradores (tabela central)
CREATE TABLE IF NOT EXISTS colaboradores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL UNIQUE,
  departamento_id INT NOT NULL,
  cargo_id INT NOT NULL,
  gestor_id INT NULL,
  matricula VARCHAR(20) NOT NULL UNIQUE,
  nome_completo VARCHAR(150) NOT NULL,
  cpf CHAR(11) NOT NULL UNIQUE,
  email_corporativo VARCHAR(150) NOT NULL UNIQUE,
  telefone VARCHAR(20) NULL,
  data_nascimento DATE NOT NULL,
  regime_contratacao ENUM('CLT', 'ESTAGIO', 'PJ') NOT NULL DEFAULT 'CLT',
  pis_pasep VARCHAR(14) NULL,
  ctps_numero VARCHAR(20) NULL,
  ctps_serie VARCHAR(10) NULL,
  recebe_vt BOOLEAN NOT NULL DEFAULT TRUE,
  dependentes_irrf INT NOT NULL DEFAULT 0,
  data_admissao DATE NOT NULL,
  data_demissao DATE NULL,
  salario_atual DECIMAL(10, 2) NOT NULL,
  status ENUM('ATIVO', 'FERIAS', 'AFASTADO', 'DESLIGADO') NOT NULL DEFAULT 'ATIVO',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_colaborador_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
  CONSTRAINT fk_colaborador_departamento
    FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_colaborador_cargo
    FOREIGN KEY (cargo_id) REFERENCES cargos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_colaborador_gestor
    FOREIGN KEY (gestor_id) REFERENCES colaboradores(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 5. Histórico de movimentações salariais e promoções (Auditoria)
CREATE TABLE IF NOT EXISTS historico_movimentacoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  colaborador_id INT NOT NULL,
  cargo_anterior_id INT NOT NULL,
  cargo_novo_id INT NOT NULL,
  salario_anterior DECIMAL(10, 2) NOT NULL,
  salario_novo DECIMAL(10, 2) NOT NULL,
  motivo VARCHAR(255) NOT NULL,
  registrado_por INT NOT NULL,
  data_alteracao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_mov_colaborador
    FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_cargo_anterior
    FOREIGN KEY (cargo_anterior_id) REFERENCES cargos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_cargo_novo
    FOREIGN KEY (cargo_novo_id) REFERENCES cargos(id) ON DELETE RESTRICT,
  CONSTRAINT fk_mov_usuario
    FOREIGN KEY (registrado_por) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Controle de férias, atestados e licenças
CREATE TABLE IF NOT EXISTS ferias_ausencias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  colaborador_id INT NOT NULL,
  aprovador_id INT NULL,
  tipo ENUM('FERIAS', 'ATESTADO', 'LICENCA') NOT NULL,
  data_inicio DATE NOT NULL,
  data_fim DATE NOT NULL,
  status ENUM('PENDENTE', 'APROVADO', 'REJEITADO') NOT NULL DEFAULT 'PENDENTE',
  observacao TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_ausencia_colaborador
    FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ausencia_aprovador
    FOREIGN KEY (aprovador_id) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Folha de pagamento e holerites mensais
CREATE TABLE IF NOT EXISTS folha_pagamento (
  id INT AUTO_INCREMENT PRIMARY KEY,
  colaborador_id INT NOT NULL,
  competencia CHAR(7) NOT NULL COMMENT 'Formato AAAA-MM',
  salario_bruto DECIMAL(10, 2) NOT NULL,
  adicionais DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  desconto_inss DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  desconto_irrf DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  desconto_vt DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  outros_descontos DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  fgts_empresa DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  salario_liquido DECIMAL(10, 2) NOT NULL,
  status ENUM('RASCUNHO', 'FECHADA', 'PAGA') NOT NULL DEFAULT 'RASCUNHO',
  data_pagamento DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uk_folha_colaborador_competencia (colaborador_id, competencia),
  CONSTRAINT fk_folha_colaborador
    FOREIGN KEY (colaborador_id) REFERENCES colaboradores(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ============================================================================
-- DADOS INICIAIS (SEED)
-- ============================================================================

INSERT INTO departamentos (nome, centro_custo) VALUES
  ('Recursos Humanos', 'CC-100'),
  ('Tecnologia da Informação', 'CC-200'),
  ('Financeiro e Contábil', 'CC-300');

INSERT INTO cargos (titulo, nivel, salario_base) VALUES
  ('Analista de Departamento Pessoal', 'PLENO', 3800.00),
  ('Desenvolvedor Full-Stack', 'JUNIOR', 3500.00),
  ('Desenvolvedor Full-Stack', 'PLENO', 6200.00),
  ('Gerente de Recursos Humanos', 'GESTAO', 8500.00);
```

### Criando o Primeiro Usuário Administrador (`ADMIN_RH`)

Dentro da pasta `backend`, gere um hash `bcrypt` para a senha desejada executando:

```bash
node -e "console.log(require('bcrypt').hashSync('Admin@123', 10))"
```

Em seguida, insira o usuário administrador no MySQL substituindo `<HASH_GERADO>` pelo resultado do comando acima:

```sql
USE rh_system;

INSERT INTO usuarios (nome, email, senha_hash, role, ativo)
VALUES ('Administrador RH', 'admin@rhsystem.com.br', '<HASH_GERADO>', 'ADMIN_RH', TRUE);
```

---

## Como Rodar o Projeto Localmente

### 1. Clonar o repositório
```bash
git clone [https://github.com/Jottape7777/SEU-REPOSITORIO.git](https://github.com/Jottape7777/SEU-REPOSITORIO.git)
cd SEU-REPOSITORIO
```

### 2. Configurar e iniciar o Back-end
```bash
cd backend
npm install
```

Crie um arquivo `.env` na raiz da pasta `backend` com base nas suas credenciais do MySQL:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=sua_senha_mysql
DB_NAME=rh_system
JWT_SECRET=uma_chave_secreta_forte_aqui
JWT_EXPIRES_IN=8h
```

Inicie o servidor em modo de desenvolvimento:
```bash
npm run dev
```

### 3. Configurar e iniciar o Front-end
Em outro terminal, acesse a pasta `frontend`:

```bash
cd frontend
npm install
npm run dev
```

Acesse o endereço exibido no terminal (geralmente `http://localhost:5173`) e faça login com `admin@rhsystem.com.br` e a senha cadastrada.