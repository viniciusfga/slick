# Ranking da Turma — Documentação de Apresentação

> **Plataforma web de gamificação educacional e quiz ao vivo em tempo real**, inspirada na estética *arcade / game show*, desenvolvida para engajar alunos em sala de aula com acesso via celular (PIN ou QR Code), telão projetado e relatórios pedagógicos.

---

## Navegação Rápida

| Documento | Conteúdo Principal | Foco na Apresentação |
|---|---|---|
| **[01 — Projeto e Proposta](./01-projeto.md)** | Problema, justificativa, objetivo geral, público-alvo, solução e diferenciais | `0:00 – 2:00` |
| **[02 — Funcionalidades](./02-funcionalidades.md)** | Fluxos visuais das funcionalidades implementadas, parciais e planejadas | `2:00 – 3:30` |
| **[03 — Arquitetura e Dados](./03-arquitetura.md)** | Arquitetura geral, stack tecnológica, tempo real (Socket.IO) e persistência (Firestore + fallback local) | `3:30 – 6:30` |
| **[04 — Integração com Firebase](./04-firebase.md)** | Banco de dados Cloud Firestore (`slick-quiz`), coleções, segurança e regras publicadas | `6:30 – 7:30` |
| **[05 — Roteiro de Apresentação (8 min)](./05-apresentacao.md)** | Script cronometrado bloco a bloco com fala, tela, pontos-chave e transições | `0:00 – 8:00` |
| **[06 — Apresentação: Banco de Dados](./06-apresentacao-banco-de-dados.md)** | Guia focado na disciplina de BD: classes, NoSQL, CRUD no Firestore, conexão, transações e segurança | `5:00 – 7:00` |

---

## Visão Geral em 30 Segundos

```mermaid
flowchart LR
    P["Professor (Painel Web)"] -->|"Cria turmas, quizzes e sala"| S["Servidor Node.js (Express + Socket.IO)"]
    S <-->|"WebSocket em tempo real"| A["Alunos no Celular (PIN / QR Code)"]
    S -->|"Sincronização instantânea"| T["Modo Projetor (Telão da Sala)"]
    S -->|"Firebase Admin SDK"| D[("Cloud Firestore (slick-quiz) + Fallback JSON")]
```

### Estado Atual do Projeto

| Dimensão | Status Atual |
|---|---|
| **Gestão de turmas, alunos e pontuação** | Implementado |
| **Sala ao Vivo (PIN, QR Code LAN e 3 modos de entrada)** | Implementado |
| **Biblioteca, editor e motor de Quiz ao Vivo** | Implementado |
| **Modo Projetor em tempo real (Ranking da Turma)** | Implementado |
| **Relatório Final, Histórico por turma e Exportação PDF/CSV** | Implementado |
| **Avatares e personalização** | Parcial (catálogo de 46 avatares pelo professor; customização pelo aluno planejada) |
| **Integração com Firebase (Cloud Firestore + Security Rules)** | Implementado (projeto `slick-quiz` via Firebase Admin SDK; autenticação multi-professor planejada) |

---

## Tecnologias Principais

| Camada | Tecnologias Utilizadas |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 3, Framer Motion, Lucide React |
| **Recursos Visuais** | DiceBear (`adventurer` e `bottts`), `qrcode.react` (QR Code SVG) |
| **Tempo Real** | Socket.IO Client + Socket.IO Server (WebSocket com fallback HTTP polling) |
| **Backend** | Node.js, Express 4, TypeScript, TSX, CORS |
| **Persistência** | Cloud Firestore (`slick-quiz`: coleções `classes`, `quizzes`, `history`, `meta`) com espelho/fallback em JSON local + cache `localStorage` |
| **Orquestração** | `concurrently` (execução simultânea de frontend `:5173` e backend `:3001`) |

---

## Rotas da Aplicação

| Rota | Interface | Uso em Sala |
|---|---|---|
| `#/` | **Painel do Professor** | Controle de turmas, alunos, pontuação, backups e histórico |
| `#/projetor` | **Modo Projetor** | Pódio animado e ranking completo no datashow |
| `#/questionarios` | **Biblioteca de Questionários** | Criação, edição, prévia e importação/exportação de quizzes |
| `#/lobby` | **Sala ao Vivo (Host)** | PIN, QR Code, lista de entrada, condução do Quiz ao Vivo e relatório |
| `#/entrar` | **Interface do Aluno** | Entrada mobile-first por PIN/QR Code sem login e resposta em tempo real |

---

Próximo documento:** [01 — Projeto e Proposta](./01-projeto.md)
