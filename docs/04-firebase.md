# 04 — Integração com Firebase (Cloud Firestore)

[← Arquitetura](./03-arquitetura.md) · [Início](./README.md) · [Próximo: Roteiro de Apresentação →](./05-apresentacao.md)

---

> **Estado Atual:** o **Cloud Firestore** está implementado no backend (`ranking-turma/server`) via **Firebase Admin SDK**, configurado para o projeto **Slick** (`slick-quiz`), com **migração automática** dos arquivos JSON locais e **fallback local** caso as credenciais ainda não estejam presentes.

---

## Projeto Firebase Configurado

| Propriedade | Valor |
|---|---|
| **Nome do projeto** | Slick |
| **ID do projeto** | `slick-quiz` |
| **Número do projeto** | `393109392774` |
| **Banco de dados** | Cloud Firestore (via `firebase-admin` no backend) |

---

## Coleções no Cloud Firestore

Cada entidade do sistema é persistida em sua própria coleção para evitar o limite de 1 MiB por documento e facilitar inspeção no Console do Firebase:

| Coleção / Documento | Equivalente Local (`server/data/`) | Dados Armazenados |
|---|---|---|
| `meta/state` | Metadados de `classes.json` | `version`, `revision`, `activeClassId`, `classOrder` e `updatedAt` |
| `classes/{classId}` | `classes.json` | Turma, cor, ícone, status `archived` e lista de alunos com pontuações |
| `meta/quizzes` | Metadados de `quizzes.json` | `version`, `revision`, `quizOrder` e `updatedAt` |
| `quizzes/{quizId}` | `quizzes.json` | Questionário, configurações de pontuação, perguntas e alternativas |
| `history/{entryId}` | `history.json` | Relatórios finais de quizzes aplicados à turma (últimos 200 ordenados por `savedAt`) |

---

## Como Ativar e Conectar ao Projeto `slick-quiz`

1. **Crie o banco Cloud Firestore** no Console do Firebase (se ainda não criou):
   - Acesse [Firestore Database (`slick-quiz`)](https://console.firebase.google.com/project/slick-quiz/firestore) → **Criar banco de dados** → modo de produção.
2. **Gere a chave privada da conta de serviço**:
   - Acesse [Configurações → Contas de serviço (`slick-quiz`)](https://console.firebase.google.com/project/slick-quiz/settings/serviceaccounts/adminsdk).
   - Clique em **Gerar nova chave privada** para baixar o arquivo JSON.
3. **Salve a chave no servidor** (arquivo já listado no `.gitignore`):
   - Salve como `ranking-turma/server/serviceAccountKey.json`, **ou**
   - Copie `ranking-turma/server/.env.example` para `ranking-turma/server/.env` e configure `FIREBASE_SERVICE_ACCOUNT_PATH` ou `FIREBASE_SERVICE_ACCOUNT_JSON`.
4. **Inicie o projeto**:
   - Execute `npm run dev` na raiz.
   - No primeiro boot com Firestore vazio, os dados existentes em `ranking-turma/server/data/*.json` são **migrados automaticamente** para o Firestore.
   - Verifique em `http://localhost:3001/health` se `"storage": "firestore"` está ativo.

---

## Segurança (Backend + Firestore Security Rules)

- **Firestore Security Rules (`firestore.rules`)**: toda comunicação com o Firestore é feita pelo servidor Node.js via **Firebase Admin SDK**. As regras publicadas no projeto `slick-quiz` bloqueiam leitura e escrita direta de clientes (`allow read, write: if false;`) nas coleções `meta`, `classes`, `quizzes`, `history` e no fallback `{document=**}`, impedindo acesso direto ao gabarito (`isCorrect`) ou alteração de pontuações.
  - Para republicar as regras após qualquer ajuste, execute na raiz do projeto:
    ```bash
    npm run firebase:deploy-rules
    ```
- **Isolamento de ações administrativas (Professor vs. Alunos na LAN)**: rotas e eventos administrativos (`PUT/POST/DELETE /api/*`, `GET /api/quizzes`, `state:sync`, `quizzes:*`, `room:create`) são autorizados automaticamente em `localhost` (PC do professor) e bloqueados para dispositivos na rede, salvo mediante envio de `ADMIN_ACCESS_KEY` (opcional).
- **Anti-fraude no Quiz ao Vivo**: PIN criptográfico (`crypto.randomInt`), comparação em tempo constante de `hostToken`, vínculo estrito entre `socket.id` e `participantId` em respostas/saídas, proteção contra sequestro de sessão ativa, rate limit por IP e sanitização de URLs de imagem (`http://` / `https://`).
- **Credenciais protegidas**: `serviceAccountKey.json`, `*firebase-adminsdk*.json` e `.env` estão listados no `.gitignore` para nunca irem ao repositório.

---

## Arquitetura Atual (Híbrida: Node.js + Socket.IO + Cloud Firestore)

```mermaid
flowchart TB
    subgraph Usuarios["Dispositivos (Web / Mobile)"]
        Prof["Professor (Painel / Questionários / Lobby)"]
        Proj["Modo Projetor (#/projetor)"]
        Alu["Alunos no Celular (#/entrar)"]
    end

    subgraph Backend["Servidor Node.js + Express + Socket.IO (:3001)"]
        WS["Socket.IO + Motor do Quiz (RAM)"]
        Stores["stateStore / quizStore / historyStore"]
    end

    subgraph Firebase["Firebase — Projeto slick-quiz"]
        FS[("Cloud Firestore (meta, classes, quizzes, history)")]
    end

    JSON[("Espelho / Fallback JSON local (server/data)")]

    Prof <--> WS
    Proj <--> WS
    Alu <--> WS
    WS --> Stores
    Stores <-->|"Firebase Admin SDK"| FS
    Stores -.->|"Backup / Fallback offline"| JSON
```

---

## Próximos Passos Possíveis

- **Firebase Authentication**: login de professores (Google/E-mail) para isolar dados por `teachers/{teacherId}/...`.
- **Deploy em nuvem**: hospedar o servidor Node.js (Cloud Run, Render ou Railway) com `FIREBASE_SERVICE_ACCOUNT_JSON` e `STORAGE_DRIVER=firestore`.

---

[← Arquitetura](./03-arquitetura.md) · [Início](./README.md) · [Próximo: Roteiro de Apresentação →](./05-apresentacao.md)
