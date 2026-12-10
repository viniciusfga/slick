# 06 — Apresentação para a Disciplina de Banco de Dados (Cloud Firestore)

[← Roteiro Geral](./05-apresentacao.md) · [Início](./README.md)

---

> Documento preparado exclusivamente para a apresentação da disciplina de **Banco de Dados**, com foco em **modelagem de dados (classes/entidades)**, **NoSQL orientado a documentos**, **implementação do CRUD no Cloud Firestore**, **conexão segura**, **transações em lote**, **integridade**, **recuperação** e **regras de segurança** — sem entrar em detalhes de frontend ou lógica complexa de servidor.

---

## 1. Contextualização Rápida (30 segundos)

O **Slick (Ranking da Turma)** é uma aplicação web de gamificação escolar onde o professor gerencia **turmas**, **alunos**, **questionários (quizzes)** e **histórico de relatórios de desempenho**.

Para atender aos requisitos da disciplina, toda a persistência foi implementada em **NoSQL orientado a documentos** utilizando o **Firebase Cloud Firestore** (projeto `slick-quiz`, nº `393109392774`).

---

## 2. Relação com os Capítulos da Disciplina

| Capítulo da Disciplina | Como Foi Aplicado no Projeto |
|---|---|
| **Cap. 1 — Projeto de BD e Modelagem** | Definição das entidades principais (`ClassRoom`, `Student`, `Quiz`, `QuizQuestion`, `QuizOption`, `QuizHistoryEntry`), chaves primárias (`id`), relacionamentos e restrições de domínio. |
| **Cap. 2 — SGBDs, DML e Consultas** | Operações equivalentes a DML (CRUD completo: inserção, leitura, atualização e remoção) e consultas ordenadas/limitadas (`orderBy('savedAt', 'desc').limit(200)`). |
| **Cap. 3 — Transações e Concorrência** | Escritas atômicas com `WriteBatch` do Firestore (lotes de até 450 operações), fila sequencial de escrita (`writeQueue`) para evitar condições de corrida e controle de versão por `revision`. |
| **Cap. 4 — Integridade, Recuperação e Segurança** | Validação/sanitização de schema antes da persistência; recuperação via replicação em nuvem + backup local atômico (`.tmp` → `.bak`); segurança com **Firestore Security Rules** publicadas. |
| **Cap. 5 — Bancos de Dados Distribuídos** | Cloud Firestore gerenciado e replicado automaticamente pelo Google Cloud, desacoplado da máquina local. |
| **Cap. 7 — NoSQL** | Adoção de banco orientado a documentos, escolhendo estrategicamente quando **embutir dados** (desnormalização controlada) e quando **separar em coleções**. |
| **Cap. 8 — MongoDB (Comparativo)** | Estrutura análoga a coleções e documentos JSON/BSON do MongoDB, porém em modelo *serverless* gerenciado no Cloud Firestore. |
| **Cap. 9 — Cloud Firestore** | Implementação prática completa com coleções, documentos, `WriteBatch`, consultas ordenadas, **Firebase Admin SDK** e **Security Rules** publicadas no Console. |

---

## 3. Classes e Entidades Principais do Banco de Dados

O projeto trabalha com **4 entidades principais de domínio** (além das subentidades de perguntas/alternativas e dos documentos de metadados):

1. **`ClassRoom` (Turma)** — representa uma turma escolar e contém seus alunos.
2. **`Student` (Aluno)** — representa um aluno com nome, avatar, pontuação acumulada e visibilidade.
3. **`Quiz` (Questionário)** — representa um questionário completo com regras de pontuação (`QuizScoringConfig`), perguntas (`QuizQuestion`) e alternativas (`QuizOption`).
4. **`QuizHistoryEntry` (Histórico de Relatórios)** — registra cada aplicação de quiz em uma turma, vinculada via `classId`, contendo o relatório final (`QuizFinalReport`).

### Diagrama de Classes (Modelo de Dados)

```mermaid
classDiagram
    class ClassRoom {
        +string id
        +string name
        +string color
        +string icon
        +boolean archived
        +number createdAt
        +number updatedAt
        +Student[] students
    }

    class Student {
        +string id
        +string name
        +string avatar
        +number score
        +boolean hidden
    }

    class Quiz {
        +string id
        +string title
        +string description
        +string category
        +string color
        +string icon
        +number createdAt
        +number updatedAt
        +QuizScoringConfig scoring
        +QuizQuestion[] questions
    }

    class QuizScoringConfig {
        +number basePoints
        +boolean speedBonusEnabled
        +boolean streakBonusEnabled
        +number streakStep
        +number streakMaxBonus
    }

    class QuizQuestion {
        +string id
        +string type
        +string prompt
        +number timeLimit
        +string pointsMode
        +string explanation
        +string imageUrl
        +QuizOption[] options
    }

    class QuizOption {
        +string id
        +string text
        +boolean isCorrect
    }

    class QuizHistoryEntry {
        +string id
        +string classId
        +string className
        +number savedAt
        +boolean appliedPointsToRanking
        +QuizFinalReport report
    }

    class StateMeta {
        +number version
        +number revision
        +string activeClassId
        +string[] classOrder
        +number updatedAt
    }

    class QuizzesMeta {
        +number version
        +number revision
        +string[] quizOrder
        +number updatedAt
    }

    ClassRoom "1" *-- "0..*" Student : contem
    ClassRoom "1" -- "0..*" QuizHistoryEntry : referencia via classId
    Quiz "1" *-- "1" QuizScoringConfig : configura
    Quiz "1" *-- "1..*" QuizQuestion : possui
    QuizQuestion "1" *-- "2..4" QuizOption : oferece
    StateMeta ..> ClassRoom : ordena e controla revisao
    QuizzesMeta ..> Quiz : ordena e controla revisao
```

### Decisão de Modelagem NoSQL (Embutir × Separar Coleções)

No modelo orientado a documentos (Cap. 7 e Cap. 9), a modelagem segue o padrão de acesso dos dados e respeita o limite de **1 MiB por documento** do Cloud Firestore:

| Decisão | Onde Foi Aplicada | Justificativa Técnica |
|---|---|---|
| **Documentos separados em coleções** | `classes/{classId}`, `quizzes/{quizId}`, `history/{entryId}` | Evita o limite de 1 MiB por documento (principalmente em `history`, que guarda até 200 relatórios detalhados) e permite atualizar ou excluir 1 item sem reescrever toda a base. |
| **Subdocumentos embutidos (desnormalização)** | `students[]` dentro de `classes/{classId}` e `questions[]` / `options[]` dentro de `quizzes/{quizId}` | Uma turma sempre é lida com todos os seus alunos para montar o ranking, e um quiz sempre é carregado completo. Embutir evita múltiplas leituras (*joins* manuais) e reduz custo/latência. |
| **Documentos de metadados (`meta`)** | `meta/state` e `meta/quizzes` | O Firestore não garante ordem fixa de inserção em coleções; os arrays `classOrder` e `quizOrder` preservam a ordem definida pelo professor, enquanto `revision` registra a versão atual do estado. |

---

## 4. Estrutura das Coleções no Cloud Firestore (`slick-quiz`)

```text
Cloud Firestore (Projeto: slick-quiz)
├── meta/
│   ├── state              # version, revision, activeClassId, classOrder[], updatedAt
│   └── quizzes            # version, revision, quizOrder[], updatedAt
├── classes/
│   └── {classId}          # Dados da turma + array students[]
├── quizzes/
│   └── {quizId}           # Dados do quiz + scoring + array questions[] (com options[])
└── history/
    └── {entryId}          # classId, className, savedAt, appliedPointsToRanking, report
```

### Exemplos de Documentos Armazenados

#### Documento em `classes/{classId}`
```json
{
  "id": "m8a2x1k9p",
  "name": "3o Ano A - Banco de Dados",
  "color": "#46178f",
  "icon": "T",
  "archived": false,
  "createdAt": 1765380000000,
  "updatedAt": 1765381200000,
  "students": [
    { "id": "s101", "name": "Mariah", "avatar": "f-1", "score": 2410 },
    { "id": "s102", "name": "Joaquim", "avatar": "m-2", "score": 3750 }
  ]
}
```

#### Documento em `quizzes/{quizId}`
```json
{
  "id": "quiz-demo-geral",
  "title": "Desafio de Conhecimentos Gerais",
  "category": "Geral",
  "scoring": {
    "basePoints": 1000,
    "speedBonusEnabled": true,
    "streakBonusEnabled": true,
    "streakStep": 100,
    "streakMaxBonus": 500
  },
  "questions": [
    {
      "id": "q-geral-1",
      "type": "multiple_choice",
      "prompt": "Qual e o maior planeta do Sistema Solar?",
      "timeLimit": 20,
      "pointsMode": "normal",
      "options": [
        { "id": "o1", "text": "Saturno", "isCorrect": false },
        { "id": "o2", "text": "Jupiter", "isCorrect": true }
      ]
    }
  ]
}
```

#### Documento em `history/{entryId}`
```json
{
  "id": "hist-9k2a1",
  "classId": "m8a2x1k9p",
  "className": "3o Ano A - Banco de Dados",
  "savedAt": 1765382500000,
  "appliedPointsToRanking": true,
  "report": {
    "quizTitle": "Desafio de Conhecimentos Gerais",
    "totalParticipants": 18,
    "accuracyRate": 78
  }
}
```

---

## 5. Como Foi Feita a Conexão com o Cloud Firestore

A conexão com o Firebase foi feita na camada de persistência (`ranking-turma/server/src/storage/firebase.ts`) utilizando o **Firebase Admin SDK** (`firebase-admin`), sem expor chaves ou acesso direto ao banco no navegador do usuário.

```mermaid
flowchart LR
    App["Interface Web (Professor / Projetor / Alunos)"] -->|"API / WebSocket"| Srv["Camada de Persistencia (Node.js)"]
    Srv -->|"Firebase Admin SDK (Service Account)"| FS[("Cloud Firestore - Projeto slick-quiz")]
    Srv -.->|"Espelho / Fallback offline"| JSON[("Backup JSON Local")]
```

### Etapas da Conexão na Inicialização

1. **Carregamento das credenciais**: o sistema lê a chave privada de **Conta de Serviço** (`serviceAccountKey.json`, fora do Git via `.gitignore`) ou variáveis de ambiente (`FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_SERVICE_ACCOUNT_PATH`, `GOOGLE_APPLICATION_CREDENTIALS`).
2. **Inicialização do SDK**: chama `initializeApp({ credential: cert(serviceAccount), projectId: 'slick-quiz' })` e obtém a instância do banco com `getFirestore(app)`.
3. **Configuração de integridade de campos**: ativa `db.settings({ ignoreUndefinedProperties: true })` para evitar falhas quando campos opcionais (como `hidden`, `explanation` ou `imageUrl`) não estiverem preenchidos.
4. **Verificação de conectividade**: realiza uma leitura leve em `meta/_connection_check` para confirmar que o banco `slick-quiz` está acessível antes de liberar o servidor.
5. **Carga inicial e migração automática**: ao iniciar, carrega `classes`, `quizzes` e `history` do Firestore. Se o Firestore estiver vazio na primeira execução e houver dados em JSON local, os dados são **migrados automaticamente** para a nuvem.
6. **Diagnóstico em tempo real**: o endpoint `GET /health` retorna `{"storage": "firestore", "firebase": {"enabled": true, "projectId": "slick-quiz"}}`, comprovando a conexão ativa.

---

## 6. Implementação do CRUD no Cloud Firestore

| Entidade / Coleção | Create (Criar) | Read (Ler / Consultar) | Update (Atualizar) | Delete (Excluir) |
|---|---|---|---|---|
| **Turmas e Alunos (`classes` + `meta/state`)** | `batch.set(classes/{id}, cls)` ao criar ou duplicar turma / cadastrar aluno | `collection('classes').get()` + `doc('meta/state').get()` ordenando por `classOrder` | `batch.set(classes/{id}, cls)` ao editar turma, aluno, pontuação ou arquivar + atualiza `meta/state` | `batch.delete(classes/{id})` para turmas removidas + remoção de aluno no array `students` |
| **Questionários (`quizzes` + `meta/quizzes`)** | `batch.set(quizzes/{id}, quiz)` ao criar ou importar questionários | `collection('quizzes').get()` + `doc('meta/quizzes').get()` ordenando por `quizOrder` | `batch.set(quizzes/{id}, quiz)` atualizando apenas o documento alterado + `meta/quizzes` | `batch.delete(quizzes/{id})` + atualização de `quizOrder` em `meta/quizzes` |
| **Histórico (`history`)** | `batch.set(history/{id}, entry)` ao salvar relatório de um quiz aplicado | `collection('history').orderBy('savedAt', 'desc').limit(200).get()` | Retenção automática dos 200 relatórios mais recentes | `batch.delete(history/{id})` ao remover um relatório do histórico |

---

## 7. Transações, Concorrência, Integridade, Recuperação e Segurança

### Gerenciamento de Transações e Concorrência (Cap. 3)
- **Escritas atômicas em lote (`WriteBatch`)**: alterações que envolvem múltiplos documentos (como atualizar uma turma/quiz e seu documento `meta` com `revision` e ordem) são enviadas em um único `WriteBatch` (`batch.commit()`), garantindo comportamento tudo-ou-nada.
- **Respeito ao limite do Firestore**: lotes grandes são fatiados automaticamente em blocos de até **450 operações** (abaixo do teto de 500 operações por batch do Firestore).
- **Controle de concorrência local (`writeQueue`)**: todas as gravações passam por uma fila sequencial de Promises, evitando que duas alterações simultâneas (ex.: cliques rápidos de `+100` pontos) sobrescrevam uma à outra fora de ordem.
- **Versionamento (`revision`)**: cada alteração incrementa `revision` e registra `updatedAt`.

### Integridade e Recuperação (Cap. 4)
- **Validação de esquema (Integridade de Domínio)**: como o NoSQL não impõe DDL rígido no banco, a integridade é garantida na camada de persistência antes de gravar no Firestore — pontuação clamped em inteiros não negativos, limites de tamanho em strings/listas, validação de tempos permitidos (`10s` a `60s`) e validação de protocolo em `imageUrl` (`http://` ou `https://`).
- **Recuperação e Contingência**: o Cloud Firestore fornece replicação gerenciada na nuvem; adicionalmente, o sistema mantém um espelho local gravado de forma atômica (`.tmp` → backup `.bak` → substituição) e fallback automático caso o banco fique temporariamente indisponível.

### Segurança no Banco de Dados (Cap. 4 e Cap. 9)
- **Acesso exclusivo via servidor confiável**: clientes (navegadores e celulares) nunca acessam o Firestore diretamente.
- **Firestore Security Rules publicadas no projeto `slick-quiz`** (arquivo `firestore.rules`, publicado via `npm run firebase:deploy-rules`):

```firestore
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /meta/{docId}    { allow read, write: if false; }
    match /classes/{id}    { allow read, write: if false; }
    match /quizzes/{id}    { allow read, write: if false; }
    match /history/{id}    { allow read, write: if false; }
    match /{document=**}   { allow read, write: if false; }
  }
}
```

- **Por que `allow read, write: if false`?** Porque o **Firebase Admin SDK** autenticado pela Conta de Serviço opera com privilégios administrativos no servidor, enquanto qualquer tentativa direta de leitura/escrita por terceiros usando o ID do projeto (`slick-quiz`) é bloqueada na camada do banco — protegendo o gabarito (`isCorrect`) e as pontuações.
- **Proteção de credenciais**: `serviceAccountKey.json` e `.env` ficam fora do controle de versão (`.gitignore`).

---

## 8. Roteiro de Fala para Apresentação (5 a 7 minutos)

### Bloco 1 — Introdução e Escolha do NoSQL (1 min)
> "Professora, o projeto **Slick (Ranking da Turma)** é um sistema web de gamificação e quizzes em sala de aula que utiliza **Cloud Firestore** como banco de dados NoSQL orientado a documentos, no projeto `slick-quiz`.
> Escolhemos o modelo orientado a documentos (Capítulos 7 e 9) porque nossas entidades principais — turmas com alunos, questionários com perguntas e relatórios — têm estrutura hierárquica natural em JSON e se beneficiam de leituras rápidas sem múltiplos JOINs."

### Bloco 2 — Classes e Modelagem no Firestore (1 min 30s)
> *(Mostrar o Diagrama de Classes e a árvore de coleções)*
> "Modelamos **4 classes principais de domínio**: `ClassRoom` (Turma), `Student` (Aluno), `Quiz` (Questionário, contendo `QuizQuestion`, `QuizOption` e `QuizScoringConfig`) e `QuizHistoryEntry` (Histórico de Relatórios), além dos documentos de metadados `meta/state` e `meta/quizzes`.
> Aplicamos duas estratégias clássicas de NoSQL: **embutimos** os alunos dentro da turma e as perguntas dentro do quiz porque eles sempre são lidos juntos; já `classes`, `quizzes` e `history` ficam em **coleções separadas** para respeitar o limite de 1 MiB por documento do Firestore e permitir atualizações pontuais."

### Bloco 3 — Como Foi Feita a Conexão com o Cloud Firestore (1 min)
> *(Mostrar o diagrama de conexão e o endpoint `/health`)*
> "A conexão com o Cloud Firestore foi implementada utilizando o **Firebase Admin SDK** autenticado com chave de **Conta de Serviço** (`serviceAccountKey.json`).
> Na inicialização, o SDK conecta ao projeto `slick-quiz`, valida a conectividade com o Firestore, ativa `ignoreUndefinedProperties` e carrega todas as coleções — fazendo inclusive migração automática se existir algum dado local prévio. No endpoint `/health` conseguimos verificar em tempo real que o banco ativo é o `firestore` no projeto `slick-quiz`."

### Bloco 4 — Demonstração do CRUD ao Vivo no Firestore (1 min 30s)
> *(Com a aplicação aberta de um lado e o Console do Firestore do outro)*
> "Vou demonstrar o CRUD completo refletindo em tempo real no Console do Firebase:
> 1. **Create**: crio uma nova turma e um aluno (ou novo quiz) e atualizo o Console — o documento aparece na coleção `classes` (ou `quizzes`).
> 2. **Read**: recarrego a aplicação e os dados vêm diretamente do Firestore, respeitando a ordem salva em `meta/state` e, no histórico, usando consulta ordenada `orderBy('savedAt', 'desc').limit(200)`.
> 3. **Update**: altero a pontuação de um aluno ou edito o nome da turma — apenas o documento correspondente e o contador `revision` em `meta/state` são atualizados em lote.
> 4. **Delete**: removo o item de teste e o documento é apagado no Firestore."

### Bloco 5 — Transações, Integridade, Recuperação e Segurança (1 min 30s)
> *(Mostrar a aba Regras no Console do Firestore)*
> "Conectando com os Capítulos 3 e 4 da disciplina:
> - **Transações e concorrência**: usamos `WriteBatch` do Firestore para gravar documento + metadados de forma atômica, fatiando em lotes de até 450 operações, somado a uma fila sequencial de escrita (`writeQueue`) e controle de `revision`.
> - **Integridade e recuperação**: como o Firestore é *schemaless*, validamos tipos, intervalos e URLs antes da escrita; além da replicação na nuvem, mantemos espelho local atômico como contingência.
> - **Segurança**: publicamos **Firestore Security Rules** no projeto `slick-quiz` bloqueando todo acesso direto de clientes (`allow read, write: if false`). Apenas o servidor autenticado com Firebase Admin SDK lê e grava no banco, garantindo que alunos nunca consigam acessar o gabarito (`isCorrect`) nem alterar notas diretamente no Firestore."

---

## 9. Checklist Antes de Apresentar

- [ ] Conferir se `ranking-turma/server/serviceAccountKey.json` está presente.
- [ ] Rodar `npm run dev` e conferir no terminal: `[Firebase] Cloud Firestore conectado! Projeto: slick-quiz`.
- [ ] Abrir `http://localhost:3001/health` para mostrar `"storage": "firestore"` e `"projectId": "slick-quiz"`.
- [ ] Deixar o Console do Firebase aberto em duas abas:
  - Dados: `https://console.firebase.google.com/project/slick-quiz/firestore/data`
  - Regras: `https://console.firebase.google.com/project/slick-quiz/firestore/rules`
- [ ] Ter `docs/06-apresentacao-banco-de-dados.md` aberto no GitHub (para exibir o Diagrama de Classes e o diagrama de conexão renderizados).
