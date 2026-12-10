# 🏆 Ranking da Turma — Gamificação Escolar & Sala ao Vivo (Lobby)

Aplicação web interativa em tempo real com estética arcade/Kahoot, criada para engajar alunos através de pontuação dinâmica, pódio animado, projeção em sala de aula e **Sala de Espera ao Vivo (Live Lobby)** com sincronização via WebSockets.

---

## 🚀 Como Rodar o Projeto

Você pode instalar as dependências e iniciar **Frontend + Backend juntos** diretamente da raiz do projeto:

```bash
# 1. Instalar todas as dependências (raiz, frontend e backend)
npm install

# 2. Iniciar os servidores de desenvolvimento (Express :3001 + Vite :5173)
npm run dev

# Opcional — Iniciar com túnel público Cloudflare (para alunos no 4G/5G ou outro Wi-Fi):
npm run tunnel

# Opcional — Publicar firestore.rules no projeto Firebase (slick-quiz):
npm run firebase:deploy-rules
```

### Rotas disponíveis

| Rota | Interface | Descrição |
|---|---|---|
| `http://localhost:5173/#/` | **Painel do Professor** | Gestão de alunos, pontuação e controle da turma |
| `http://localhost:5173/#/projetor` | **Modo Projetor** | Apresentação em telão/datashow com pódio animado |
| `http://localhost:5173/#/lobby` | **Sala de Espera (Host)** | PIN gigante, QR Code de entrada, lista de participantes ao vivo |
| `http://localhost:5173/#/entrar` | **Entrada do Aluno** | Digitação do PIN (sem login), geração de apelido e avatar aleatório |

---

## 📱 Acesso por Celulares e Dispositivos na Rede Local (Wi-Fi)

Para que os alunos entrem na sala utilizando seus próprios celulares conectados ao mesmo Wi-Fi:

1. Descubra o IP local do computador do professor no terminal:
   ```bash
   ipconfig   # no Windows (procure por IPv4, ex: 192.168.1.15)
   ```
2. Compartilhe o QR Code exibido na tela da **Sala de Espera (`#/lobby`)** ou informe o link:
   ```text
   http://192.168.1.15:5173/#/entrar
   ```
3. O aluno digita o PIN de 6 dígitos exibido no telão e entra instantaneamente com um apelido gerado pelo servidor (ex: "Tigre Veloz", "Raposa Azul").

> **Nota:** O Vite está configurado com `host: '0.0.0.0'` e proxy reverso para `/socket.io`, permitindo que os dispositivos na rede se comuniquem com o WebSocket na porta `5173` ou diretamente na porta `3001` sem bloqueios de CORS.

---

## 🎮 Como Funciona

### 1. Painel do Professor (`#/`):
- **Gestão de Alunos:** Cadastre novos estudantes, altere nomes e selecione avatares personalizados.
- **Ocultar Alunos do Ranking:** Botão com ícone de olho para ocultar ou reexibir qualquer aluno do ranking e do projetor com 1 clique, sem perder pontuação.
- **Pontuação Rápida:** Botões de clique rápido (`+10`, `+50`, `+100`, `+500`, `-100`) ou valor livre.
- **Criar Sala ao Vivo:** Inicia a Sala de Espera para a turma entrar pelo celular.
- **Abrir Projetor:** Abre a tela de apresentação em uma nova aba/janela.

### 2. Sala de Espera ao Vivo — Host (`#/lobby`):
- **PIN de 6 dígitos único** gerado pelo servidor.
- **QR Code** de entrada rápida.
- **Contador e lista animada de alunos** em tempo real com Framer Motion.
- **Iniciar Atividade:** Notifica todos os participantes simultaneamente e bloqueia novas entradas.
- **Integração:** Botão para importar alunos do Lobby diretamente para o Ranking da Turma.
- **Proteção contra desconexão:** Janela de tolerância de 25s que permite recarregar a página sem encerrar a sala.

### 3. Entrada do Participante (`#/entrar`):
- Interface minimalista e responsiva (mobile-first).
- Apenas digitação do PIN (não solicita nome, e-mail ou senha).
- Geração aleatória de apelidos em português (400+ combinações de Animais e Adjetivos).
- Tela de espera com animação do avatar, PIN e status de conexão.
- Notificação em tempo real quando o professor inicia a atividade.

### 4. Modo Projetor (`#/projetor`):
- Pódio dinâmico (1º, 2º e 3º colocados) com coroa dourada brilhante.
- Transições animadas com `LayoutGroup` do Framer Motion.
- Ocultamento automático do cursor e botões após 2,5s (pressione `F` para tela cheia).

---

## 🛠️ Tecnologias Utilizadas

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, Dicebear, QRCode.react, Socket.IO Client.
- **Backend:** Node.js, Express, Socket.IO, TypeScript, TSX, CORS, `firebase-admin`, `dotenv`.
- **Banco de Dados:** Firebase Cloud Firestore (projeto `slick-quiz`, coleções `classes`, `quizzes`, `history` e `meta`) com espelho/fallback em JSON local e Firestore Security Rules publicadas.
- **Orquestração:** Concurrently e Cloudflare Tunnel (`npm run tunnel`).

---

## 📂 Estrutura de Arquivos

```text
slick/
├── package.json              # Scripts raiz (dev, build, install:all com concurrently)
├── README.md                 # Documentação completa
└── ranking-turma/            # Frontend e Backend da aplicação
    ├── server/               # Backend Express + Socket.IO (Porta 3001)
    │   ├── package.json
    │   ├── tsconfig.json
    │   └── src/
    │       ├── index.ts              # Servidor HTTP + Express
    │       ├── socket.ts             # Configuração Socket.IO e CORS
    │       ├── rooms/
    │       │   ├── roomManager.ts    # Gerenciador de salas em memória
    │       │   ├── roomTypes.ts      # Contratos e tipos do Socket.IO
    │       │   └── nicknameGenerator.ts # Geração de apelidos (Animal + Adjetivo)
    │       └── events/
    │           ├── hostEvents.ts     # Eventos do professor (criar, iniciar, encerrar)
    │           └── playerEvents.ts   # Eventos dos alunos (entrar, reconectar)
    ├── package.json
    ├── vite.config.ts        # Configuração do Vite (host 0.0.0.0 + proxy Socket.IO)
    └── src/
        ├── App.tsx           # Roteamento por hash (#/, #/projetor, #/lobby, #/entrar)
        ├── Admin.tsx         # Painel do professor com botão "Criar Sala ao Vivo"
        ├── Projector.tsx     # Modo projetor
        ├── store.ts          # Estado do ranking e persistência local
        ├── avatars.ts        # Avatares Dicebear e Emojis
        ├── ui.tsx            # Componentes visuais reutilizáveis
        ├── types/
        │   └── lobby.ts      # Contratos de tipos do lobby no frontend
        ├── services/
        │   └── socket.ts     # Singleton de conexão Socket.IO
        ├── hooks/
        │   ├── useHostSocket.ts    # Hook de controle da sala do professor
        │   └── useLobbySocket.ts   # Hook do participante no lobby
        └── components/
            └── lobby/
                ├── LobbyHost.tsx       # Tela do professor no lobby
                ├── LobbyJoin.tsx       # Tela de entrada dos alunos
                ├── LobbyPlayer.tsx     # Tela de espera do participante
                └── ParticipantList.tsx # Grade animada de participantes
```

---

## 🏗️ Build de Produção

```bash
npm run build
```
Esse comando compila o backend TypeScript e gera os assets otimizados do frontend em `ranking-turma/dist/`.
