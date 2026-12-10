# 01 — Projeto, Problema e Proposta

[← Início](./README.md) · [Próximo: Funcionalidades →](./02-funcionalidades.md)

---

## Problema

Em sala de aula, professores enfrentam dificuldade para **manter o engajamento contínuo dos alunos** e **obter retorno imediato sobre o aprendizado** durante as aulas.

| Gargalo em Sala de Aula | Consequência Prática |
|---|---|
| **Participação passiva** | Alunos se dispersam facilmente em aulas puramente expositivas |
| **Ferramentas externas com barreiras** | Exigem cadastro de contas para alunos, planos pagos ou internet estável |
| **Feedback tardio** | Dúvidas da turma só aparecem após provas ou correções manuais |
| **Gestão fragmentada** | Pontuação de participação, quizzes e histórico ficam espalhados em planilhas |

---

## Justificativa

A **gamificação educacional** transforma a participação cotidiana e a revisão de conteúdos em experiências dinâmicas e colaborativas.

Do ponto de vista de **Sistemas de Informação**, o projeto também demonstra na prática:
- **Comunicação bidirecional de baixa latência** entre múltiplos dispositivos na mesma rede local (Wi-Fi escolar).
- **Integração entre operação em tempo real e apoio à decisão pedagógica** (relatórios com taxa de acerto por questão e tempo médio de resposta).
- **Acessibilidade operacional**: funciona localmente sem exigir login dos alunos e sem custo de licenciamento.

---

## Objetivo Geral

Desenvolver uma **aplicação web interativa de gamificação escolar** que permita ao professor gerenciar turmas, aplicar quizzes ao vivo em tempo real via rede local, projetar rankings animados em sala e gerar relatórios de desempenho para apoiar o acompanhamento pedagógico.

### Objetivos Específicos

- **Reduzir atrito de entrada**: conectar celulares dos alunos em segundos via PIN de 6 dígitos ou QR Code.
- **Unificar gamificação contínua e quizzes**: integrar pontos de participação diária com resultados de questionários ao vivo.
- **Fornecer feedback instantâneo**: exibir resultados, gabarito, explicações e métricas detalhadas ao final da atividade.
- **Garantir continuidade técnica**: persistência em nuvem com **Firebase Cloud Firestore** (`slick-quiz`), espelho/fallback em JSON local e suporte a túnel público (`npm run tunnel`) para acesso via 4G/5G.

---

## Público-Alvo

```mermaid
flowchart LR
    subgraph Direto["Usuários Diretos"]
        P["Professores (Fundamental, Médio, Técnico e Superior)"]
        A["Alunos (Celular ou navegador, sem cadastro)"]
    end
    subgraph Contexto["Contexto de Uso"]
        C["Salas presenciais com projetor e Wi-Fi local"]
    end
    P --> C
    A --> C
```

---

## Solução Proposta

O **Ranking da Turma** reúne em um único sistema web dois ciclos complementares de gamificação:

```mermaid
flowchart LR
    T["1. Gestão de Turmas - Cadastro e lista em lote"] --> L["2. Sala ao Vivo - PIN, QR Code e 3 modos"]
    L --> Q["3. Quiz ao Vivo - Timer, velocidade e streak"]
    Q --> R["4. Relatório Pedagógico - Métricas, histórico e PDF"]
    R -->|"Soma pontos ao ranking"| P["5. Modo Projetor - Pódio animado no telão"]
    P -.->|"Ciclo contínuo nas aulas"| T
```

### Comparativo: Problema × Solução

| Problema | Como o Ranking da Turma Resolve |
|---|---|
| Barreira de login para alunos | Entrada imediata por **PIN de 6 dígitos ou QR Code** com detecção automática de IP local |
| Dependência de internet externa | Execução completa em **rede local (Wi-Fi da sala)** com cache offline no navegador |
| Quizzes desconectados da nota/participação | **Integração direta**: pontos do quiz podem ser somados automaticamente ao ranking da turma |
| Falta de diagnóstico após a aula | **Relatório Final** com desempenho por pergunta, histórico salvo e exportação em **PDF (A4)** |
| Quedas momentâneas de Wi-Fi | **Reconexão automática** preservando sessão do aluno e tolerância de 25s para o professor |

---

## Principais Diferenciais

- **Zero cadastro para o aluno**: entra em segundos com celular no mesmo Wi-Fi.
- **QR Code inteligente para LAN**: backend identifica automaticamente o IPv4 da rede Wi-Fi (ignorando interfaces virtuais/VPN/WSL).
- **3 modalidades de identificação na sala**: apelido aleatório (400 combinações), nome próprio ou seleção na lista oficial da turma.
- **Pontuação dinâmica e justa**: fórmula autoritativa no servidor combinando velocidade de resposta e bônus de sequência (*streak*).
- **Do jogo ao relatório pedagógico**: pódio animado, diagnóstico por alternativa, histórico persistido e exportação em PDF e CSV.
- **Resiliência em sala**: sincronização em tempo real com tolerância a recarregamento de página e modo fallback local.

---

[← Início](./README.md) · [Próximo: Funcionalidades →](./02-funcionalidades.md)
