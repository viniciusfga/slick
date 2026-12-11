# 06 — Apresentação para a Disciplina de Banco de Dados (Cloud Firestore)

[← Roteiro Geral](./05-apresentacao.md) · [Início](./README.md)

---

## 1. Contextualização Rápida (30 segundos)

O **Slick (Ranking da Turma)** é uma aplicação web de gamificação escolar onde o professor gerencia **turmas**, **alunos**, **questionários (quizzes)** e **histórico de relatórios de desempenho**.

Para atender aos requisitos da disciplina, toda a persistência foi implementada em **NoSQL orientado a documentos** utilizando o **Firebase Cloud Firestore** (projeto `slick-quiz`, nº `393109392774`).

---

## 2. Classes e Entidades Principais do Banco de Dados

O projeto trabalha com **4 entidades principais de domínio** (além das subentidades de perguntas/alternativas e dos documentos de metadados):

1. **`ClassRoom` (Turma)** — representa uma turma escolar e contém seus alunos.
2. **`Student` (Aluno)** — representa um aluno com nome, avatar, pontuação acumulada e visibilidade.
3. **`Quiz` (Questionário)** — representa um questionário completo com regras de pontuação (`QuizScoringConfig`), perguntas (`QuizQuestion`) e alternativas (`QuizOption`).
4. **`QuizHistoryEntry` (Histórico de Relatórios)** — registra cada aplicação de quiz em uma turma, vinculada via `classId`, contendo o relatório final (`QuizFinalReport`).

### Diagrama de Classes (Modelo de Dados)

```mermaid
classDiagram
    class Turma {
        +string id
        +string nome
        +string cor
        +string icone
        +boolean arquivada
        +number criadaEm
        +number atualizadaEm
        +Aluno[] alunos
    }

    class Aluno {
        +string id
        +string nome
        +string avatar
        +number pontuacao
        +boolean oculto
    }

    class Questionario {
        +string id
        +string titulo
        +string descricao
        +string categoria
        +string cor
        +string icone
        +number criadoEm
        +number atualizadoEm
        +ConfiguracaoPontuacao configuracao
        +Questao[] questoes
    }

    class ConfiguracaoPontuacao {
        +number pontosBase
        +boolean bonusVelocidade
        +boolean bonusSequencia
        +number intervaloSequencia
        +number bonusMaximo
    }

    class Questao {
        +string id
        +string tipo
        +string enunciado
        +number tempoLimite
        +string modoPontuacao
        +string explicacao
        +string urlImagem
        +Alternativa[] alternativas
    }

    class Alternativa {
        +string id
        +string texto
        +boolean correta
    }

    class HistoricoQuestionario {
        +string id
        +string turmaId
        +string nomeTurma
        +number salvoEm
        +boolean pontosAplicadosAoRanking
        +RelatorioFinal relatorio
    }

    class MetadadosTurmas {
        +number versao
        +number revisao
        +string turmaAtivaId
        +string[] ordemTurmas
        +number atualizadoEm
    }

    class MetadadosQuestionarios {
        +number versao
        +number revisao
        +string[] ordemQuestionarios
        +number atualizadoEm
    }

    Turma "1" *-- "0..*" Aluno : possui
    Turma "1" -- "0..*" HistoricoQuestionario : referencia
    Questionario "1" *-- "1" ConfiguracaoPontuacao : utiliza
    Questionario "1" *-- "1..*" Questao : possui
    Questao "1" *-- "2..4" Alternativa : oferece
    MetadadosTurmas ..> Turma : organiza
    MetadadosQuestionarios ..> Questionario : organiza
```

---

## 3. Estrutura das Coleções no Cloud Firestore (`slick-quiz`)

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

## 4. Como Foi Feita a Conexão com o Cloud Firestore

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

### Mapa de Arquivos e Direção da Conexão no Projeto

O diagrama abaixo mostra o caminho exato dos arquivos e a **direção da conexão** desde a inicialização do servidor até as operações no Cloud Firestore:

```mermaid
flowchart TD
    ENV["ranking-turma/server/.env.example ou .env"] --> IDX["ranking-turma/server/src/index.ts (Bootstrap + /health)"]
    KEY["ranking-turma/server/serviceAccountKey.json (Credencial - fora do Git)"] --> FB["ranking-turma/server/src/storage/firebase.ts (initializeApp + getFirestore)"]
    IDX -->|"1. await initFirebase()"| FB
    FB -->|"2. Valida conexao"| FS[("Cloud Firestore - Projeto slick-quiz")]

    IDX -->|"3. Inicializa stores"| ST["ranking-turma/server/src/storage/stateStore.ts"]
    IDX -->|"3. Inicializa stores"| QZ["ranking-turma/server/src/storage/quizStore.ts"]
    IDX -->|"3. Inicializa stores"| HS["ranking-turma/server/src/storage/historyStore.ts"]

    ST -->|"getFirestoreDb() -> classes e meta/state"| FS
    QZ -->|"getFirestoreDb() -> quizzes e meta/quizzes"| FS
    HS -->|"getFirestoreDb() -> history"| FS

    RULES["firestore.rules + firebase.json + .firebaserc"] --> DEPLOY["ranking-turma/server/src/scripts/deployRules.ts"]
    FB -->|"getFirebaseApp()"| DEPLOY
    DEPLOY -->|"releaseFirestoreRulesetFromSource()"| FS
```

#### Todos os Arquivos Envolvidos na Conexão e Persistência

| Ordem / Direção | Caminho do Arquivo no Projeto | Papel na Conexão com o Banco de Dados |
|---|---|---|
| **1. Projeto Firebase** | `.firebaserc` | Define o projeto padrão do Firebase (`slick-quiz`). |
| **2. Config. de Regras** | `firebase.json` | Vincula o serviço `firestore` ao arquivo `firestore.rules`. |
| **3. Regras do Banco** | `firestore.rules` | Define as **Firestore Security Rules** (bloqueio de acesso direto de clientes nas coleções `meta`, `classes`, `quizzes`, `history` e `{document=**}`). |
| **4. Dependências** | `ranking-turma/server/package.json` | Declara `firebase-admin` (SDK do Firestore), `dotenv` (variáveis de ambiente) e o script `firebase:deploy-rules`. |
| **5. Credenciais** | `ranking-turma/server/serviceAccountKey.json` | Chave privada da Conta de Serviço baixada do Console do Firebase (protegida no `.gitignore` para não subir ao GitHub). |
| **6. Variáveis de Ambiente** | `ranking-turma/server/.env.example` *(e `.env` local)* | Configura `STORAGE_DRIVER`, `FIREBASE_PROJECT_ID=slick-quiz` e formas alternativas de credencial (`FIREBASE_SERVICE_ACCOUNT_PATH` / `FIREBASE_SERVICE_ACCOUNT_JSON`). |
| **7. Entrada / Bootstrap** | `ranking-turma/server/src/index.ts` | Carrega `dotenv/config`, executa `await initFirebase()`, inicializa os 3 stores (`initStateStore`, `initQuizStore`, `initHistoryStore`) e expõe o status da conexão em `GET /health`. |
| **8. Núcleo da Conexão** | `ranking-turma/server/src/storage/firebase.ts` | Resolve as credenciais, inicializa `initializeApp(cert(...))`, cria a instância `getFirestore(app)` com `ignoreUndefinedProperties: true`, testa a conexão em `meta/_connection_check` e exporta `getFirestoreDb()` e `COLLECTIONS`. |
| **9. CRUD de Turmas/Alunos** | `ranking-turma/server/src/storage/stateStore.ts` | Consome `getFirestoreDb()` para ler, migrar e gravar documentos em `classes/{classId}` e `meta/state` via `WriteBatch`. |
| **10. CRUD de Questionários** | `ranking-turma/server/src/storage/quizStore.ts` | Consome `getFirestoreDb()` para ler, migrar, atualizar e excluir documentos em `quizzes/{quizId}` e `meta/quizzes` via `WriteBatch`. |
| **11. CRUD de Histórico** | `ranking-turma/server/src/storage/historyStore.ts` | Consome `getFirestoreDb()` para consultar (`orderBy('savedAt', 'desc').limit(200)`), inserir e excluir documentos em `history/{entryId}`. |
| **12. Deploy de Regras** | `ranking-turma/server/src/scripts/deployRules.ts` | Reutiliza `initFirebase()` e `getFirebaseApp()` para publicar `firestore.rules` diretamente no projeto `slick-quiz` via `firebase-admin/security-rules`. |

#### Localização na Árvore de Pastas

```text
slick/
├── .firebaserc                                     # Projeto padrão (slick-quiz)
├── firebase.json                                   # Aponta para firestore.rules
├── firestore.rules                                 # Regras de segurança publicadas no Firestore
└── ranking-turma/
    └── server/
        ├── package.json                            # Dependências firebase-admin e dotenv
        ├── .env.example                            # Modelo de variáveis do Firebase
        ├── serviceAccountKey.json                  # Chave da Conta de Serviço (local, fora do Git)
        └── src/
            ├── index.ts                            # Bootstrap: chama initFirebase() e inicia os stores
            ├── scripts/
            │   └── deployRules.ts                  # Publica firestore.rules no projeto slick-quiz
            └── storage/
                ├── firebase.ts                     # Núcleo da conexão (Admin SDK + getFirestore)
                ├── stateStore.ts                   # Persistência Firestore: classes + meta/state
                ├── quizStore.ts                    # Persistência Firestore: quizzes + meta/quizzes
                └── historyStore.ts                 # Persistência Firestore: history (orderBy + limit)
```

---

## 6. Implementação do CRUD no Cloud Firestore

| Entidade / Coleção | Create (Criar) | Read (Ler / Consultar) | Update (Atualizar) | Delete (Excluir) |
|---|---|---|---|---|
| **Turmas e Alunos (`classes` + `meta/state`)** | `batch.set(classes/{id}, cls)` ao criar ou duplicar turma / cadastrar aluno | `collection('classes').get()` + `doc('meta/state').get()` ordenando por `classOrder` | `batch.set(classes/{id}, cls)` ao editar turma, aluno, pontuação ou arquivar + atualiza `meta/state` | `batch.delete(classes/{id})` para turmas removidas + remoção de aluno no array `students` |
| **Questionários (`quizzes` + `meta/quizzes`)** | `batch.set(quizzes/{id}, quiz)` ao criar ou importar questionários | `collection('quizzes').get()` + `doc('meta/quizzes').get()` ordenando por `quizOrder` | `batch.set(quizzes/{id}, quiz)` atualizando apenas o documento alterado + `meta/quizzes` | `batch.delete(quizzes/{id})` + atualização de `quizOrder` em `meta/quizzes` |
| **Histórico (`history`)** | `batch.set(history/{id}, entry)` ao salvar relatório de um quiz aplicado | `collection('history').orderBy('savedAt', 'desc').limit(200).get()` | Retenção automática dos 200 relatórios mais recentes | `batch.delete(history/{id})` ao remover um relatório do histórico |

---

## 7. Transações, Concorrência, Integridade, Recuperação e Segurança

### Gerenciamento de Transações e Concorrência
- **Escritas atômicas em lote (`WriteBatch`)**: alterações que envolvem múltiplos documentos (como atualizar uma turma/quiz e seu documento `meta` com `revision` e ordem) são enviadas em um único `WriteBatch` (`batch.commit()`), garantindo comportamento tudo-ou-nada.
- **Respeito ao limite do Firestore**: lotes grandes são fatiados automaticamente em blocos de até **450 operações** (abaixo do teto de 500 operações por batch do Firestore).
- **Controle de concorrência local (`writeQueue`)**: todas as gravações passam por uma fila sequencial de Promises, evitando que duas alterações simultâneas (ex.: cliques rápidos de `+100` pontos) sobrescrevam uma à outra fora de ordem.
- **Versionamento (`revision`)**: cada alteração incrementa `revision` e registra `updatedAt`.

### Integridade e Recuperação
- **Validação de esquema (Integridade de Domínio)**: como o NoSQL não impõe DDL rígido no banco, a integridade é garantida na camada de persistência antes de gravar no Firestore — pontuação clamped em inteiros não negativos, limites de tamanho em strings/listas, validação de tempos permitidos (`10s` a `60s`) e validação de protocolo em `imageUrl` (`http://` ou `https://`).
- **Recuperação e Contingência**: o Cloud Firestore fornece replicação gerenciada na nuvem; adicionalmente, o sistema mantém um espelho local gravado de forma atômica (`.tmp` → backup `.bak` → substituição) e fallback automático caso o banco fique temporariamente indisponível.

### Segurança no Banco de Dados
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

