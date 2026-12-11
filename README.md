# Ranking da Turma — Versão Terminal

Versão simplificada do projeto em **TypeScript (Node.js)**, executada exclusivamente no terminal, estruturada em **3 classes**:

- `Aluno` (`src/Aluno.ts`) — representa o estudante e sua pontuação.
- `Turma` (`src/Turma.ts`) — gerencia os alunos e exibe o ranking ordenado.
- `Quiz` (`src/Quiz.ts`) — gerencia perguntas e aplica a pontuação ao aluno.

Os dados iniciam em memória com uma turma, alunos e um quiz de exemplo prontos para teste. Os arquivos de configuração do Firebase (`.firebaserc`, `firebase.json`, `firestore.rules`) na raiz.

## Como rodar

```bash
# Instalar dependências
npm install

# Executar direto em modo desenvolvimento
npm run dev

# Ou compilar e executar o JavaScript gerado
npm run build
npm start
```

## Estrutura

```text
slick/
├── src/
│   ├── Aluno.ts        # Classe Aluno
│   ├── Turma.ts        # Classe Turma
│   ├── Quiz.ts         # Classe Quiz
│   └── index.ts        # Menu interativo no terminal
├── firebase.json       # Configuração Firebase mantida
├── firestore.rules     # Regras do Firestore mantidas
├── .firebaserc         # Projeto Firebase mantido
├── package.json
└── tsconfig.json
```
