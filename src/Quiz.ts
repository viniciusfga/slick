import { Aluno } from './Aluno.js';

export interface Pergunta {
  enunciado: string;
  alternativas: string[];
  correta: number; // índice 0-based
  pontos: number;
}

export interface ResultadoResposta {
  acertou: boolean;
  pontosGanhos: number;
  respostaCorreta: string;
}

export class Quiz {
  public readonly id: number;
  public titulo: string;
  private perguntas: Pergunta[] = [];

  constructor(id: number, titulo: string) {
    this.id = id;
    this.titulo = titulo.trim();
  }

  public adicionarPergunta(
    enunciado: string,
    alternativas: string[],
    correta: number,
    pontos: number = 100
  ): void {
    if (alternativas.length < 2) {
      throw new Error('Uma pergunta precisa de pelo menos 2 alternativas.');
    }
    if (correta < 0 || correta >= alternativas.length) {
      throw new Error('Índice da alternativa correta inválido.');
    }
    this.perguntas.push({
      enunciado: enunciado.trim(),
      alternativas: alternativas.map((a) => a.trim()),
      correta,
      pontos,
    });
  }

  public listarPerguntas(): Pergunta[] {
    return [...this.perguntas];
  }

  public responder(indicePergunta: number, resposta: number, aluno: Aluno): ResultadoResposta {
    const pergunta = this.perguntas[indicePergunta];
    if (!pergunta) {
      throw new Error('Pergunta não encontrada.');
    }

    const acertou = resposta === pergunta.correta;
    const pontosGanhos = acertou ? pergunta.pontos : 0;

    if (acertou) {
      aluno.adicionarPontos(pontosGanhos);
    }

    return {
      acertou,
      pontosGanhos,
      respostaCorreta: pergunta.alternativas[pergunta.correta],
    };
  }
}
