# 02 — Funcionalidades do Sistema

[← Projeto](./01-projeto.md) · [Início](./README.md) · [Próximo: Arquitetura →](./03-arquitetura.md)

---

## Matriz de Status das Funcionalidades

| Módulo | Status | Resumo do Estado Real no Código |
|---|---|---|
| **Gerenciamento de Turmas e Alunos** | Implementado | Múltiplas turmas, importação de chamada em lote, arquivamento, backup JSON e exportação CSV |
| **Entrada por PIN e QR Code** | Implementado | PIN único (6 dígitos), QR Code com detecção de IP LAN, 3 modos de identificação e reconexão |
| **Questionários (Biblioteca e Editor)** | Implementado | CRUD completo, múltipla escolha e V/F, pré-visualização, validação e importação/exportação JSON |
| **Quiz ao Vivo** | Implementado | Motor autoritativo em 5 fases, timer sincronizado, placar parcial e modo Sala Livre |
| **Pontuação e Ranking** | Implementado | Pontuação manual rápida/em lote + cálculo dinâmico por velocidade e *streak* no quiz |
| **Modo Projetor** | Implementado | Tela `#/projetor` dedicada ao Ranking Geral da Turma em tempo real com pódio animado |
| **Relatório Final e Histórico** | Implementado | KPIs, gráfico de acertos, análise por pergunta, histórico no servidor e exportação em PDF (A4) |
| **Avatares e Personalização** | Parcial | 46 avatares selecionáveis pelo professor e atribuição automática no lobby; escolha pelo aluno planejada |
| **Áudio (BGM / Efeitos Sonoros)** | Planejado | Há documento de curadoria de áudio na raiz, mas ainda não há reprodução de áudio no código |
| **Firebase (Cloud Firestore + Security Rules)** | Implementado | Persistência em nuvem no projeto `slick-quiz` (`classes`, `quizzes`, `history`, `meta`), migração automática e regras publicadas |

---

## 1. Gerenciamento de Turmas e Alunos (`#/`)

- **Múltiplas turmas**: criação, edição, escolha de cor (8 opções) e ícone (12 emojis), duplicação (com ou sem pontuações), arquivamento e exclusão.
- **Cadastro flexível**: inclusão individual ou **Importação de Lista** colando a chamada inteira (remove numeração automática como `1. Ana` e ignora duplicados).
- **Privacidade pedagógica**: botão de olho (`Ocultar`) retira temporariamente um aluno do ranking e do projetor sem apagar sua pontuação.
- **Portabilidade**: backup/restauração em JSON (mesclar ou substituir) e exportação da turma em **CSV** (UTF-8 com BOM compatível com Excel).

---

## 2. Entrada por PIN ou QR Code (`#/lobby` e `#/entrar`)

```mermaid
flowchart LR
    H["Professor abre #/lobby"] --> G["Servidor gera PIN (6 dígitos) e detecta IP Wi-Fi"]
    G --> QR["Exibe PIN gigante e QR Code"]
    QR --> M{"Modo de Identificação"}
    M -->|"Aleatório"| R["Apelido Animal + Adjetivo (400 combinações)"]
    M -->|"Nome Próprio"| N["Aluno digita nome (2 a 30 caracteres, único)"]
    M -->|"Lista da Turma"| C["Aluno seleciona nome na chamada cadastrada"]
    R --> E["Aluno entra na Sala de Espera (até 50 participantes)"]
    N --> E
    C --> E
```

- **Proteções ativas**: limite de 10 tentativas/minuto por conexão (*rate limiting*), expiração automática de salas após 2 horas e janela de **25 segundos** caso o professor recarregue a página.
- **Reconexão do aluno**: sessão salva em `sessionStorage`, permitindo voltar à sala mesmo com o quiz já iniciado.

---

## 3. Questionários (`#/questionarios`)

| Recurso | Detalhes Implementados |
|---|---|
| **Tipos de pergunta** | Múltipla Escolha (até 4 opções com cores e formas `▲ ◆ ● ■`) e Verdadeiro ou Falso |
| **Configurações por pergunta** | Tempo (`10s` a `60s`), peso (`Normal`, `Dobro 2x`, `Sem pontos`), explicação pedagógica e URL de imagem opcional |
| **Regras de pontuação** | Pontos base (padrão `1.000`), ativação de bônus por velocidade e bônus de sequência (*streak*) |
| **Organização e reuso** | Busca, filtro por 9 categorias, pré-visualização, duplicação, 2 quizzes demo e importar/exportar JSON |

---

## 4. Quiz ao Vivo (`QuizHostStage` e `QuizPlayerStage`)

A sala suporta dois modos: **Sala Livre** (sem questionário, apenas presença e importação para a turma) ou **Quiz ao Vivo** com um questionário vinculado.

```mermaid
flowchart LR
    I["INTRO - Contagem de 3s"] --> A["ACTIVE - Pergunta e Timer"]
    A -->|"Tempo acaba, todos respondem ou avanço manual"| R["RESULT - Gabarito, barras e feedback"]
    R -->|"Há próxima pergunta"| L["LEADERBOARD - Placar parcial"]
    L -->|"Próxima pergunta"| I
    R -->|"Última pergunta"| P["PODIUM - Pódio e Relatório Final"]
```

- **Sincronização de tempo**: cada cliente calcula o deslocamento de relógio (`clockOffsetMs`) com base no `serverNow` enviado pelo servidor.
- **Encerramento inteligente**: quando 100% dos alunos conectados respondem, a pergunta fecha automaticamente após `450 ms`.

---

## 5. Pontuação e Ranking

### Pontuação Manual (Painel do Professor)
- Botões rápidos por aluno: `+10`, `+50`, `+100`, `+500`, `-100`.
- Campo livre: adicionar, subtrair ou definir pontuação exata.
- Ações coletivas: bonificar toda a turma visível (`+10`, `+50`, `+100`) ou zerar pontos mantendo os alunos.

### Pontuação Dinâmica no Quiz ao Vivo (Calculada no Servidor)

$$P = \operatorname{round}\!\left(B \times \left(0{,}5 + 0{,}5 \times \frac{t_r}{t_t}\right)\right) + \text{bônus}_{\text{streak}}$$

| Variável | Significado no Sistema |
|---|---|
| $B$ | Pontuação base configurada no quiz (padrão `1.000`; `2.000` em perguntas `2x`; `0` em perguntas sem pontos) |
| $t_r / t_t$ | Fração do tempo restante em relação ao tempo limite da pergunta |
| $\text{bônus}_{\text{streak}}$ | A partir de 2 acertos seguidos: `+100` por acerto consecutivo até o teto padrão de `+500` |

- **Empates**: o ranking aplica ordenação justa com mesma posição para pontuações iguais (ex.: `1º, 1º, 3º`).
- **Integração com a turma**: ao fim do quiz, o professor pode somar os pontos obtidos diretamente ao ranking acumulado da turma (vinculando pelo ID do aluno da chamada ou pelo nome).

---

## 6. Modo Projetor (`#/projetor`)

- **Foco visual**: pódio animado para o Top 3 (com coroa dourada para o 1º lugar) e grade responsiva para os demais alunos.
- **Animações reativas**: transições suaves de ultrapassagem (`Framer Motion LayoutGroup`) e balões temporários de variação (`+100`, `-50`).
- **Usabilidade no datashow**: atalho `F` para tela cheia, ocultamento automático de botões e cursor após `2,5s`, indicador `Ao vivo / Offline` e suporte a fixação de turma por URL (`#/projetor?turma=<id>`).

> **Escopo atual**: a rota `#/projetor` exibe o **Ranking Geral da Turma**. Durante o **Quiz ao Vivo**, o telão exibe o palco do host em `#/lobby`.

---

## 7. Relatório Final e Histórico (`QuizReportView` e `ClassHistoryModal`)

Ao finalizar um quiz (`PODIUM`), o servidor gera automaticamente o relatório completo:

| Bloco do Relatório | Informações Apresentadas |
|---|---|
| **Indicadores Gerais (KPIs)** | Total de participantes, taxa de acertos e erros (gráfico donut SVG), média de pontuação e classificação (*Excelente* a *Precisa de Reforço*) |
| **Destaques** | Melhor desempenho geral e resposta mais rápida registrada |
| **Ranking Final** | Posição, pontuação, acertos, melhor *streak* e tempo médio de resposta por aluno |
| **Análise por Pergunta** | Taxa de acerto, tempo médio, gabarito e distribuição percentual por alternativa |
| **Ações Pós-Quiz** | **Somar pontos ao ranking da turma**, **Salvar no Histórico** (até 200 registros no servidor) e **Exportar PDF (A4)** |

---

## 8. Avatares e Personalização

| Aspecto | Status | Situação no Projeto |
|---|---|---|
| **Catálogo de 46 avatares** | Implementado | 5 categorias: *Meninos* (8) e *Meninas* (8) via DiceBear `adventurer`, *Robôs* (6) via DiceBear `bottts`, *Animais* (12) e *Criaturas* (12) em emoji |
| **Troca de avatar pelo professor** | Implementado | Seletor visual por categoria no Painel do Professor ao cadastrar ou editar alunos |
| **Avatar automático no Lobby** | Implementado | Sorteio entre 24 avatares (animais e criaturas) nos modos *Aleatório* e *Nome Próprio*; reuso do avatar cadastrado no modo *Lista da Turma* |
| **Identidade visual de turmas e quizzes** | Implementado | Personalização de cor temática e ícone/emoji para cada turma e questionário |
| **Escolha/edição de avatar pelo próprio aluno** | Planejado | Atualmente o aluno recebe o avatar atribuído automaticamente ou pela lista da turma |
| **Customização avançada e cosméticos desbloqueáveis** | Planejado | Personalização de traços/acessórios e recompensas por conquistas para versões futuras |

---

[← Projeto](./01-projeto.md) · [Início](./README.md) · [Próximo: Arquitetura →](./03-arquitetura.md)
