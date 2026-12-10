# 05 — Roteiro de Apresentação (8 Minutos)

[← Firebase](./04-firebase.md) · [Início](./README.md)

---

## Visão Geral do Cronograma

| Tempo | Duração | Etapa | Documento de Apoio |
|---|---|---|---|
| **0:00 – 1:00** | 1 min | Problema e justificativa | [01 — Projeto](./01-projeto.md) |
| **1:00 – 2:00** | 1 min | Proposta e objetivos | [01 — Projeto](./01-projeto.md) |
| **2:00 – 3:30** | 1 min 30s | Demonstração das funcionalidades | [02 — Funcionalidades](./02-funcionalidades.md) |
| **3:30 – 5:30** | 2 min | Arquitetura e tecnologias | [03 — Arquitetura](./03-arquitetura.md) |
| **5:30 – 6:30** | 1 min | Estrutura e persistência dos dados | [03 — Arquitetura](./03-arquitetura.md) |
| **6:30 – 7:30** | 1 min | Planejamento de integração com Firebase | [04 — Firebase](./04-firebase.md) |
| **7:30 – 8:00** | 30 s | Conclusão e diferenciais | [README](./README.md) |

---

## 1. Problema e Justificativa (`0:00 – 1:00`)

### O que falar
> "Bom dia/boa noite, professor. Hoje apresento o **Ranking da Turma**, um sistema web de gamificação escolar em tempo real.
> O projeto parte de um problema bem comum em sala de aula: manter o engajamento contínuo dos alunos e obter retorno rápido sobre o aprendizado durante a própria aula.
> Ferramentas externas existentes costumam exigir cadastro de alunos, internet estável o tempo todo ou planos pagos — além de deixarem a pontuação diária da turma separada dos quizzes.
> Como projeto de Sistemas de Informação, nossa justificativa é unir engajamento em tempo real, baixo atrito operacional em rede local e dados estruturados que apoiam a decisão pedagógica do professor."

### O que mostrar na tela
- Página inicial da documentação (`docs/README.md`) ou o **Painel do Professor (`#/`)** já aberto em segundo plano.

### Informações essenciais
- Problema central: baixo engajamento + retorno pedagógico tardio + barreiras de login/internet.
- Relevância para SI: tempo real, usabilidade em sala e apoio à decisão com relatórios.

### Transição
> "Para resolver esse cenário de ponta a ponta, definimos a proposta e os objetivos do sistema."

---

## 2. Proposta e Objetivos (`1:00 – 2:00`)

### O que falar
> "A proposta do **Ranking da Turma** é concentrar em uma única aplicação web todo o ciclo de gamificação da sala: gestão de turmas e pontuação contínua, criação de questionários, execução de quizzes ao vivo via celular e projeção de resultados em telão.
> O objetivo geral é permitir que o professor engaje a turma em segundos — sem exigir cadastro dos alunos — e transforme cada atividade em um diagnóstico claro de acertos, erros e tempo de resposta.
> Além disso, o sistema foi estruturado com foco em operação imediata em rede local hoje, mas já pensando na evolução futura para a nuvem."

### O que mostrar na tela
- Fluxo da solução em [01 — Projeto](./01-projeto.md) (ciclo: Turmas → Sala ao Vivo → Quiz → Relatório → Projetor).

### Informações essenciais
- Público-alvo: professores e alunos em aulas presenciais.
- Ciclo fechado: gamificação contínua + quiz ao vivo + feedback pedagógico.

### Transição
> "Agora vou mostrar rapidamente, na prática, como as principais funcionalidades operam em sala."

---

## 3. Demonstração das Funcionalidades (`2:00 – 3:30`)

### O que falar
> "Aqui no **Painel do Professor (`#/`)**, gerenciamos múltiplas turmas com cor, ícone, importação de chamada em lote, botão para ocultar alunos sem perder pontos, pontuação rápida e backup em JSON ou CSV.
> Em **Questionários (`#/questionarios`)**, o professor cria e pré-visualiza quizzes de múltipla escolha ou verdadeiro/falso, definindo tempo por pergunta, peso 2x, explicação e bônus de sequência.
> Ao abrir a **Sala ao Vivo (`#/lobby`)**, o servidor gera um PIN de 6 dígitos e um **QR Code já apontando para o IP Wi-Fi local**. O professor escolhe se os alunos entram com apelido aleatório, nome próprio ou selecionando o nome na lista da turma.
> No celular (`#/entrar`), o aluno entra sem login, responde em tempo real e recebe feedback imediato. No final, o sistema gera o **Relatório Final** com pódio, taxa de acerto por questão, histórico salvo, exportação em **PDF** e um clique para somar os pontos ao ranking — que atualiza instantaneamente no **Modo Projetor (`#/projetor`)** com pódio animado.
> Vale destacar que o catálogo de 46 avatares já está funcional pelo painel do professor, enquanto a escolha e customização do avatar pelo próprio aluno faz parte das evoluções planejadas."

### O que mostrar na tela *(roteiro rápido de cliques — 90 segundos)*
1. `#/` — Trocar turma e clicar em `+100` (mostrar atualização).
2. `#/questionarios` — Mostrar rapidamente a biblioteca e 1 pergunta no editor.
3. `#/lobby` + uma aba/celular em `#/entrar` — Mostrar PIN, QR Code, entrada de 1 aluno e 1 pergunta ao vivo (ou tela de relatório).
4. `#/projetor` — Mostrar o pódio animado reagindo em tempo real.

### Informações essenciais
- Demonstrar o fluxo completo em poucos cliques sem se prender a cadastros longos.
- Deixar clara a fronteira entre o que está pronto e o que está planejado (customização de avatar pelo aluno e áudio).

### Transição
> "Visto o funcionamento para o usuário, vamos olhar por baixo dos panos: a arquitetura e as tecnologias que sustentam essa sincronização."

---

## 4. Arquitetura e Tecnologias (`3:30 – 5:30`)

### O que falar
> "A aplicação segue uma arquitetura **Cliente-Servidor em tempo real**, orquestrada em um único workspace.
> No **Frontend**, usamos **React 19, TypeScript, Vite, Tailwind CSS e Framer Motion** para entregar uma interface responsiva com estética arcade e animações fluidas de pódio, além de **DiceBear** para os avatares e **qrcode.react** para o QR Code.
> No **Backend**, usamos **Node.js, Express e Socket.IO em TypeScript**, rodando na porta 3001. O Vite atua também como proxy reverso para `/socket.io` e `/api` com `host: 0.0.0.0`, o que permite que qualquer celular na mesma rede Wi-Fi se conecte sem problemas de CORS.
> O coração do quiz ao vivo é o **QuizEngine**, uma máquina de estados **autoritativa no servidor** com 5 fases: `INTRO`, `ACTIVE`, `RESULT`, `LEADERBOARD` e `PODIUM`.
> Por que autoritativa? Porque o servidor controla o relógio, envia o `serverNow` para compensar diferença de horário entre celulares, só revela o gabarito na fase `RESULT` e calcula a pontuação por velocidade e *streak* diretamente no backend — evitando trapaças.
> Também implementamos resiliência para sala de aula: *rate limiting* na entrada, reconexão automática do aluno com `sessionId` e janela de tolerância de 25 segundos caso o professor recarregue a página."

### O que mostrar na tela
- Os 3 diagramas de [03 — Arquitetura](./03-arquitetura.md):
  1. Diagrama de **Arquitetura Geral** (30s).
  2. Diagrama de **Estados do Quiz ao Vivo** (30s).
  3. Diagrama de **Sequência** Professor Servidor Alunos Projetor (60s).

### Informações essenciais
- Stack real: React 19 + TS + Vite + Tailwind + Framer Motion + Node.js + Express + Socket.IO.
- Diferencial técnico: servidor autoritativo (gabarito protegido, cálculo de pontuação no backend, compensação de relógio e reconexão).

### Transição
> "Além da comunicação em tempo real, como o sistema organiza e garante a integridade desses dados?"

---

## 5. Estrutura e Persistência dos Dados (`5:30 – 6:30`)

### O que falar
> "Hoje o sistema usa uma estratégia de **persistência híbrida local**, pensada para funcionar sem depender de servidor externo.
> No backend, gravamos três arquivos JSON estruturados na pasta `server/data`: `classes.json` para turmas e alunos, `quizzes.json` para os questionários e `history.json` para o histórico de até 200 relatórios.
> Para evitar corrupção de dados em gravações rápidas, cada store usa **escrita atômica**: primeiro grava em um arquivo temporário `.tmp`, mantém uma cópia de segurança `.bak` e só então substitui o arquivo principal via fila sequencial.
> Já as salas ao vivo e sessões de quiz ficam em **memória RAM (`Map`)** para resposta instantânea, expirando automaticamente após 2 horas.
> No navegador, o `localStorage` funciona como cache offline com sincronização automática quando o servidor reconecta, e o `sessionStorage` guarda os tokens temporários de reconexão da sala."

### O que mostrar na tela
- Tabela de persistência e o diagrama de entidades (`erDiagram`) em [03 — Arquitetura](./03-arquitetura.md).

### Informações essenciais
- 3 camadas de armazenamento: Disco local (JSON atômico + `.bak`), Memória RAM (salas ao vivo) e Navegador (`localStorage` + `sessionStorage`).
- Limitação consciente: dados locais e salas em RAM não escalam para uso multi-escola em nuvem.

### Transição
> "E é exatamente para superar essa limitação local que planejamos a próxima etapa evolutiva do projeto: a integração com o Firebase."

---

## 6. Planejamento de Integração com Firebase (`6:30 – 7:30`)

### O que falar
> "Deixando bem claro: o **Firebase ainda não está implementado** — ele é o nosso plano arquitetural de evolução para a nuvem.
> A escolha do Firebase resolve três desafios de uma vez: acesso de qualquer dispositivo, suporte a múltiplos professores e participação dos alunos fora da rede Wi-Fi local.
> No **Cloud Firestore**, a estrutura já se encaixa naturalmente nos nossos documentos JSON, organizando coleções de `classes`, `quizzes` e `history` sob o `teacherId` de cada professor.
> Na **Autenticação**, o professor fará login com Google ou e-mail/senha, enquanto o aluno continuará entrando sem cadastro usando **Firebase Auth Anônimo** aliado ao PIN.
> Na **Segurança**, as *Security Rules* garantirão isolamento por professor e bloqueio de leitura direta do gabarito pelos alunos, mantendo a validação de respostas no backend ou em Cloud Functions.
> Como nossos módulos de persistência já são desacoplados no servidor e nos hooks do frontend, essa migração poderá ser feita de forma incremental."

### O que mostrar na tela
- Tabela **Atual × Futuro** e o diagrama da arquitetura futura em [04 — Firebase](./04-firebase.md).

### Informações essenciais
- Enfatizar que é **planejamento futuro (não implementado)**.
- Cobrir os 4 pilares: Firestore (modelo), Auth (professor + aluno anônimo), Security Rules (isolamento e gabarito) e migração incremental.

### Transição
> "Para encerrar, deixo um resumo dos principais diferenciais e resultados alcançados."

---

## 7. Conclusão e Diferenciais (`7:30 – 8:00`)

### O que falar
> "Em resumo, o **Ranking da Turma** já entrega hoje uma plataforma funcional, testável em sala de aula real, com entrada em segundos por PIN ou QR Code, motor de quiz autoritativo em tempo real, projeção animada e relatórios pedagógicos exportáveis em PDF.
> O projeto demonstra na prática arquitetura distribuída em rede local, boas práticas de persistência atômica e uma base modular pronta para evoluir com Firebase para a nuvem.
> Muito obrigado, professor! Fico à disposição para perguntas."

### O que mostrar na tela
- Tela inicial do [README da Documentação](./README.md) ou o **Modo Projetor (`#/projetor`)** com o pódio visível.

### Informações essenciais
- Fechamento objetivo reforçando entrega real + visão arquitetural + abertura para perguntas.

---

## Checklist Rápido Antes da Apresentação

- [ ] Rodar `npm run dev` na raiz do projeto e confirmar Frontend (`:5173`) e Backend (`:3001`) ativos.
- [ ] Deixar 3 abas pré-abertas: `#/`, `#/projetor` e `#/lobby` (e o celular ou aba anônima pronta em `#/entrar`).
- [ ] Conferir se há pelo menos 1 turma populada e os 2 questionários demonstrativos carregados.
- [ ] Deixar `docs/03-arquitetura.md` e `docs/04-firebase.md` abertos em visualizador Markdown com suporte a Mermaid.

---

[← Firebase](./04-firebase.md) · [Início](./README.md)
