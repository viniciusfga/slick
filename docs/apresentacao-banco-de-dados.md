# Apresentação do Projeto — Slick Simplified (Terminal + Cloud Firestore)

---

## 1. Ideia do Projeto

O **Slick Simplified** é uma versão enxuta e orientada a objetos do sistema **Ranking da Turma**, executada inteiramente no **terminal (CLI)** em **TypeScript / Node.js**.

A proposta é permitir que um professor gerencie **turmas**, cadastre e pontue **alunos**, aplique **quizzes** de múltipla escolha diretamente pelo terminal e acompanhe o **ranking** atualizado em tempo real — com uma arquitetura limpa baseada em apenas **3 classes de domínio** (`Turma`, `Aluno` e `Quiz`) e preparada para persistência em **NoSQL orientado a documentos** com **Firebase Cloud Firestore** (projeto `slick-simplified`).

---

## 2. Requisitos

### Requisitos Funcionais (RF)
- **RF01 — Gestão de Turmas:** Criar novas turmas, listar turmas existentes e alternar a turma ativa.
- **RF02 — Gestão de Alunos:** Adicionar e remover alunos dentro da turma ativa.
- **RF03 — Pontuação Manual:** Adicionar, remover e zerar pontos de um aluno específico.
- **RF04 — Ranking da Turma:** Exibir os alunos da turma ativa ordenados por maior pontuação (com desempate alfabético) e destaque para o pódio (1º, 2º e 3º lugares).
- **RF05 — Gestão de Quizzes:** Criar quizzes com título e lista de perguntas (enunciado, alternativas, índice da resposta correta e pontuação).
- **RF06 — Aplicação de Quiz:** Permitir que um aluno da turma ativa responda às perguntas de um quiz, recebendo feedback imediato e somando os pontos diretamente ao seu total no ranking.

### Requisitos Não Funcionais (RNF)
- **RNF01 — Interface Exclusiva de Terminal:** Execução via CLI utilizando `node:readline/promises`, sem interface web ou servidor HTTP.
- **RNF02 — Simplicidade Estrutural:** Modelagem restrita a **3 classes principais** (`Turma`, `Aluno` e `Quiz`).
- **RNF03 — Segurança no Banco:** Regras do Cloud Firestore configuradas em modo *deny-by-default* para clientes, permitindo acesso apenas via **Firebase Admin SDK** autenticado por `serviceAccountKey.json`.

---

## 3. Como Foi Montado

### Tecnologias
- **Linguagem:** TypeScript (`~5.7.3`) sobre Node.js.
- **Execução:**  (`npm run dev`).
- **Interface:** Terminal interativo nativo 
- **Banco de Dados (Configuração):** Firebase Cloud Firestore — projeto **`slick-simplified`**.

### Estrutura de Arquivos

```text
slick/
├── src/
│   ├── Aluno.ts             # Classe Aluno (entidade de estudante e pontuação)
│   ├── Turma.ts             # Classe Turma (agregação de alunos e ranking)
│   ├── Quiz.ts              # Classe Quiz (perguntas, alternativas e avaliação)
│   └── index.ts             # Menu interativo de terminal e dados de exemplo
├── .firebaserc              # Vínculo com o projeto Firebase (slick-simplified)
├── firebase.json            # Aponta as regras do Firestore (firestore.rules)
├── firestore.rules          # Regras de segurança do Cloud Firestore
├── serviceAccountKey.json   # Chave privada da conta de serviço (não versionada no Git)
├── package.json             # Scripts e dependências
└── tsconfig.json            # Configuração do compilador TypeScript
```

---

## 4. Diagrama Entidade-Relacionamento (DER)

No modelo de dados do **Slick Simplified**, uma **Turma** possui vários **Alunos** (composição `1:N`), e um **Quiz** é composto por várias **Perguntas** (`1:N`). Quando um **Aluno** responde a um **Quiz**, sua pontuação é atualizada.

```mermaid
erDiagram
    TURMA ||--o{ ALUNO : "contém (1:N)"
    QUIZ ||--|{ PERGUNTA : "possui (1:N)"
    ALUNO }o--o{ QUIZ : "responde (N:N)"

    TURMA {
        number id PK
        string nome
    }

    ALUNO {
        number id PK
        string nome
        number pontos
        number turmaId FK
    }

    QUIZ {
        number id PK
        string titulo
    }

    PERGUNTA {
        string enunciado
        string[] alternativas
        number correta
        number pontos
    }
```

---

## 5. Função das Classes

O domínio inteiro da aplicação é dividido em **3 classes**:

```mermaid
classDiagram
    class Turma {
        +number id
        +string nome
        -Aluno[] alunos
        +adicionarAluno(nome, pontosIniciais) Aluno
        +removerAluno(id) boolean
        +buscarAlunoPorId(id) Aluno
        +listarAlunos() Aluno[]
        +obterRanking() Aluno[]
        +exibirRanking() void
    }

    class Aluno {
        +number id
        +string nome
        +number pontos
        +adicionarPontos(valor) void
        +removerPontos(valor) void
        +zerarPontos() void
        +toString() string
    }

    class Quiz {
        +number id
        +string titulo
        -Pergunta[] perguntas
        +adicionarPergunta(enunciado, alternativas, correta, pontos) void
        +listarPerguntas() Pergunta[]
        +responder(indicePergunta, resposta, aluno) ResultadoResposta
    }

    Turma "1" *-- "0..*" Aluno : gerencia
    Quiz ..> Aluno : pontua ao responder
```

### 5.1. `Aluno` (`src/Aluno.ts`)
Representa um estudante individual e encapsula as regras de manipulação de pontuação.
- **Atributos:** `id` (identificador único na turma), `nome` e `pontos` (inicia em `0`).
- **Principais métodos:**
  - `adicionarPontos(valor)`: soma pontos positivos ao saldo do aluno.
  - `removerPontos(valor)`: subtrai pontos garantindo que o saldo nunca fique negativo (`Math.max(0, ...)`).
  - `zerarPontos()`: reinicia a pontuação para `0`.
  - `toString()`: formata a exibição do aluno no terminal.

### 5.2. `Turma` (`src/Turma.ts`)
Agrupa os alunos de uma sala de aula e centraliza a geração do ranking.
- **Atributos:** `id`, `nome` e lista privada `alunos: Aluno[]`.
- **Principais métodos:**
  - `adicionarAluno(nome, pontosIniciais)` / `removerAluno(id)` / `buscarAlunoPorId(id)`: operações CRUD em memória sobre os alunos da turma.
  - `obterRanking()`: retorna uma cópia ordenada dos alunos por pontuação decrescente (e ordem alfabética em caso de empate).
  - `exibirRanking()`: imprime a tabela formatada no terminal com medalhas (🥇, 🥈, 🥉).

### 5.3. `Quiz` (`src/Quiz.ts`)
Representa um questionário de múltipla escolha e integra-se diretamente à classe `Aluno` para atribuir pontos.
- **Atributos:** `id`, `titulo` e lista privada `perguntas: Pergunta[]` (cada pergunta contém `enunciado`, `alternativas`, `correta` e `pontos`).
- **Principais métodos:**
  - `adicionarPergunta(...)`: valida se há pelo menos 2 alternativas e se o índice da resposta correta é válido antes de cadastrar.
  - `listarPerguntas()`: retorna as perguntas cadastradas no quiz.
  - `responder(indicePergunta, resposta, aluno)`: verifica se a resposta está correta, chama `aluno.adicionarPontos(...)` em caso de acerto e retorna o resultado (`acertou`, `pontosGanhos`, `respostaCorreta`).

---

## 6. Configuração do Firebase

Credenciais de projeto:

| Propriedade | Valor |
|---|---|
| **Nome do projeto** | `slick-simplified` |
| **ID do projeto** | `slick-simplified` |
| **Número do projeto** | `544092935289` |
| **Banco de dados** | Cloud Firestore (NoSQL orientado a documentos) |
| **Autenticação** | Conta de serviço via `serviceAccountKey.json` (Firebase Admin SDK) |

### Arquivos de Configuração na Raiz

1. **`.firebaserc`** — define o projeto padrão do Firebase CLI:
```json
{
  "projects": {
    "default": "slick-simplified"
  }
}
```

2. **`firebase.json`** — vincula o arquivo de regras do Firestore:
```json
{
  "firestore": {
    "rules": "firestore.rules"
  }
}
```

3. **`firestore.rules`** — bloqueia acesso direto de clientes (protegendo gabaritos e pontuações), permitindo operações apenas via **Admin SDK**:
```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /turmas/{turmaId} {
      allow read, write: if false;
    }

    match /quizzes/{quizId} {
      allow read, write: if false;
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

4. **`serviceAccountKey.json`** — credencial privada gerada no Console do Firebase para o projeto `slick-simplified` (`544092935289`), mantida localmente na raiz e listada no `.gitignore` para nunca ser enviada ao repositório remoto.

### Coleções Planejadas no Firestore (`slick-simplified`)

- **`turmas/{turmaId}`**: armazena `{ id, nome, alunos: [{ id, nome, pontos }] }`.
- **`quizzes/{quizId}`**: armazena `{ id, titulo, perguntas: [{ enunciado, alternativas, correta, pontos }] }`.
