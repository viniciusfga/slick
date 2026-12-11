export class Aluno {
  public readonly id: number;
  public nome: string;
  public pontos: number;

  constructor(id: number, nome: string, pontos: number = 0) {
    this.id = id;
    this.nome = nome.trim();
    this.pontos = pontos;
  }

  public adicionarPontos(valor: number): void {
    if (valor <= 0) return;
    this.pontos += valor;
  }

  public removerPontos(valor: number): void {
    if (valor <= 0) return;
    this.pontos = Math.max(0, this.pontos - valor);
  }

  public zerarPontos(): void {
    this.pontos = 0;
  }

  public toString(): string {
    return `[#${this.id}] ${this.nome} — ${this.pontos} pts`;
  }
}
