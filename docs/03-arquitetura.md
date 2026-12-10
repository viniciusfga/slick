# 03 — Arquitetura, Tecnologias e Persistência

[← Funcionalidades](./02-funcionalidades.md) · [Início](./README.md) · [Próximo: Firebase →](./04-firebase.md)

---

## 1. Arquitetura Geral do Sistema

O **Ranking da Turma** segue uma arquitetura **Cliente-Servidor em Tempo Real** executada em rede local (Wi-Fi/LAN). O frontend é uma SPA (React + Vite) e o backend centraliza as regras de negócio, a sincronização via WebSocket (Socket.IO), as APIs REST auxiliares e a persistência atômica em disco.

```mermaid
flowchart TB
    subgraph Clientes["Camada de Clientes (Rede Local Wi-Fi)"]
        Prof["Painel do Professor e Lobby (#/, #/questionarios, #/lobby)"]
        Proj["Modo Projetor (#/projetor)"]
        Alu["Celulares dos Alunos (#/entrar)"]
    end

    subgraph Proxy["Vite Dev Server (:5173 | host 0.0.0.0)"]
        Vite["Entrega SPA + Proxy Reverso (/socket.io e /api → :3001)"]
    end

    subgraph Backend["Servidor Node.js + Express + Socket.IO (:3001)"]
        API["Rotas HTTP REST (/api/state, /api/quizzes, /api/history, /api/network-info)"]
        WS["Camada Socket.IO (hostEvents, playerEvents, stateEvents, quizEvents)"]
        RM["RoomManager (Salas, PIN, modos de entrada)"]
        QE["QuizEngine (Máquina de estados, timers, pontuação e relatório)"]
    end

    subgraph Dados["Camada de Persistência"]
        MEM[("Memória RAM - Salas ativas e sessões de quiz")]
        FS[("Cloud Firestore (slick-quiz) - classes, quizzes, history e meta")]
        JSON[("Espelho / Fallback JSON (server/data) - .json e .bak")]
        CACHE[("Cache do Navegador - localStorage e sessionStorage")]
    end

    Prof <--> Vite
    Proj <--> Vite
    Alu <--> Vite
    Vite <--> API
    Vite <--> WS

    Prof -.-> CACHE
    Proj -.-> CACHE
    Alu -.-> CACHE

    WS --> RM
    WS --> QE
    RM --> MEM
    QE --> MEM
    API --> FS
    WS --> FS
    FS -.-> JSON
```

---

## 2. Frontend e Backend

| Camada | Organização Principal | Responsabilidades |
|---|---|---|
| **Frontend** (`ranking-turma/src`) | SPA React com roteamento por hash (`App.tsx`), hooks (`useStore`, `useQuizzes`, `useHostSocket`, `useLobbySocket`) e componentes por domínio (`classes/`, `lobby/`, `quiz/`) | Renderização reativa, animações de pódio, QR Code, formulários, geração de PDF/CSV e cache offline em `localStorage` |
| **Backend** (`ranking-turma/server/src`) | Servidor HTTP Express + Socket.IO (`index.ts`, `socket.ts`), eventos (`events/`), domínio (`rooms/`, `quiz/`) e armazenamento (`storage/`) | Autoridade de tempo e pontuação, controle de salas por PIN, detecção de IP LAN, broadcast de estado e gravação atômica em disco |

---

## 3. Tecnologias Utilizadas

| Categoria | Tecnologia | Papel no Sistema |
|---|---|---|
| **Interface Web** | React 19 + TypeScript + Vite 8 | Componentização tipada, SPA rápida e proxy reverso para rede local |
| **Estilização e Movimento** | Tailwind CSS 3 + Framer Motion 14 + Lucide React | Estética *arcade/game show*, pódio com física *spring* e ícones |
| **Gamificação Visual** | DiceBear (`adventurer`, `bottts`) + `qrcode.react` | Avatares gerados em SVG/Data URI e QR Code dinâmico de entrada |
| **Tempo Real** | Socket.IO 4.8 (Client + Server) | Comunicação bidirecional com salas por PIN, ACKs e reconexão automática |
| **Servidor** | Node.js + Express 4 + CORS + TSX | API REST, detecção de IP Wi-Fi local e hospedagem do Socket.IO |
| **Orquestração** | `concurrently` | Inicia frontend e backend juntos com um único comando (`npm run dev`) |

---

## 4. Fluxo de Funcionamento de um Quiz ao Vivo

O `quizEngine.ts` atua como **motor autoritativo no servidor**, impedindo manipulação de tempo ou nota pelo cliente. Todas as transições de fase são disparadas pelo servidor e propagadas via evento `quiz:state`.

```mermaid
stateDiagram-v2
    [*] --> WAITING: Professor cria sala (PIN 6 dígitos)
    WAITING --> INTRO: Iniciar atividade com quiz selecionado

    state "Ciclo por Pergunta" as Ciclo {
        INTRO --> ACTIVE: Timer 3s ou avanço do professor
        ACTIVE --> RESULT: Tempo esgota, todos respondem ou avanço manual
        RESULT --> LEADERBOARD: Avançar (há próxima pergunta)
        LEADERBOARD --> INTRO: Próxima pergunta
    }

    RESULT --> PODIUM: Avançar (última pergunta)
    PODIUM --> ENDED: Encerrar sala (após salvar ou exportar relatório)
    WAITING --> ENDED: Encerrar sala ou expiração em 2h
    ENDED --> [*]
```

### Garantias do Motor ao Vivo
- **Segurança do gabarito**: na fase `ACTIVE`, o servidor envia apenas enunciado e alternativas (`LiveQuestionPublic`), ocultando `isCorrect` até a fase `RESULT`.
- **Sincronização de relógio**: o cliente compara `serverNow` com o relógio local (`clockOffsetMs`) para manter contadores alinhados entre dispositivos.
- **Tolerância a falhas**: `hostToken` (janela de 25s para o professor) e `sessionId` (para o aluno) permitem recarregar a página sem perder o progresso.

---

## 5. Comunicação em Tempo Real (Professor, Servidor, Alunos e Projetor)

```mermaid
sequenceDiagram
    actor Prof as Professor (Painel / Lobby)
    participant Srv as Servidor (Express + Socket.IO)
    actor Alu as Alunos (Celular)
    participant Proj as Modo Projetor (Telão)

    Note over Prof,Proj: 1. Abertura da Sala e Entrada dos Alunos
    Prof->>Srv: room:create + room:configure + room:select-quiz
    Srv-->>Prof: PIN (6 dígitos) + hostToken
    Alu->>Srv: room:check-pin + player:join (PIN / QR Code)
    Srv-->>Alu: Confirmação (participant, sessionId, avatar)
    Srv-->>Prof: room:participants (lista ao vivo)

    Note over Prof,Alu: 2. Execução do Quiz ao Vivo
    Prof->>Srv: room:start
    Srv-->>Prof: quiz:state (INTRO → ACTIVE)
    Srv-->>Alu: quiz:state (INTRO → ACTIVE)
    Alu->>Srv: player:answer (optionId)
    Srv-->>Prof: quiz:answer-count (X / Y responderam)
    Srv-->>Prof: quiz:state (RESULT + gabarito + barras)
    Srv-->>Alu: quiz:player-feedback (pontos, streak, posição)
    Prof->>Srv: quiz:next (até PODIUM)
    Srv-->>Prof: quiz:state (PODIUM + QuizFinalReport)

    Note over Prof,Proj: 3. Integração com Ranking da Turma e Projetor
    Prof->>Srv: state:sync (soma pontos do quiz à turma)
    Srv->>Srv: Persiste em classes.json (escrita atômica)
    Srv-->>Proj: state:updated (atualiza pódio animado ao vivo)
    Prof->>Srv: POST /api/history (salva relatório no histórico)
```

---

## 6. Estrutura e Persistência de Dados

Atualmente o sistema utiliza **persistência em nuvem com Cloud Firestore** (projeto `slick-quiz` via Firebase Admin SDK), combinada com espelho/fallback em arquivos JSON locais, cache no navegador e memória RAM para sessões efêmeras de quiz ao vivo.

| Armazenamento | Onde Fica | O que Guarda | Comportamento / Resiliência |
|---|---|---|---|
| **Cloud Firestore (`classes`, `quizzes`, `history`, `meta`)** | Firebase (`slick-quiz`) | Turmas, alunos, pontuações, questionários, histórico (até 200 relatórios) e metadados de revisão/ordem | Persistência principal via Firebase Admin SDK, com migração automática de dados locais e **Security Rules** bloqueando acesso direto de clientes |
| **Arquivos JSON (`server/data/*.json`)** | Disco Local | Espelho/fallback de `classes.json`, `quizzes.json` e `history.json` | Gravação atômica (`.tmp` → backup `.bak` → rename) para contingência offline |
| **Memória RAM (`Map`)** | Processo Node.js | Salas ativas (`rooms`), índice de reconexão e sessões de quiz ao vivo (`sessions`) | Baixíssima latência; salas expiram em 2h e são perdidas se o servidor reiniciar |
| **`localStorage`** | Navegador do Professor / Projetor | Cache local de turmas (`ranking-turma-v2`) e questionários (`ranking-turma-quizzes-v1`) | Permite operação em modo offline e sincronização entre abas via evento `storage` |
| **`sessionStorage`** | Navegador (Host e Aluno) | Credenciais temporárias de reconexão (`hostToken`, `sessionId`, `pin`) | Recupera a sessão ao recarregar a aba sem perder o lugar na sala |

### Principais Entidades de Dados

```mermaid
erDiagram
    CLASSROOM ||--o{ STUDENT : contem
    CLASSROOM ||--o{ QUIZ_HISTORY_ENTRY : registra
    QUIZ ||--o{ QUIZ_QUESTION : possui
    QUIZ_QUESTION ||--o{ QUIZ_OPTION : oferece
    LIVE_ROOM ||--o{ PARTICIPANT : recebe
    LIVE_ROOM }o--o| QUIZ : executa

    CLASSROOM {
        string id
        string name
        string color
        string icon
        boolean archived
    }
    STUDENT {
        string id
        string name
        string avatar
        number score
        boolean hidden
    }
    QUIZ {
        string id
        string title
        string category
        object scoring
    }
    QUIZ_HISTORY_ENTRY {
        string id
        string classId
        number savedAt
        object report
    }
    LIVE_ROOM {
        string pin
        string status
        string joinMode
        string classId
    }
    PARTICIPANT {
        string id
        string nickname
        string avatar
        string linkedStudentId
    }
```

---

[← Funcionalidades](./02-funcionalidades.md) · [Início](./README.md) · [Próximo: Firebase →](./04-firebase.md)
