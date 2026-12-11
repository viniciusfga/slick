import { Aluno } from './Aluno.js';

export class Turma {
  public readonly id: number;
  public nome: string;
  private alunos: Aluno[] = [];
  private proximoAlunoId: number = 1;

  constructor(id: number, nome: string) {
    this.id = id;
    this.nome = nome.trim();
  }

  public adicionarAluno(nome: string, pontosIniciais: number = 0): Aluno {
    const aluno = new Aluno(this.proximoAlunoId++, nome, pontosIniciais);
    this.alunos.push(aluno);
    return aluno;
  }

  public removerAluno(id: number): boolean {
    const index = this.alunos.findIndex((a) => a.id === id);
    if (index === -1) return false;
    this.alunos.splice(index, 1);
    return true;
  }

  public buscarAlunoPorId(id: number): Aluno | undefined {
    return this.alunos.find((a) => a.id === id);
  }

  public listarAlunos(): Aluno[] {
    return [...this.alunos];
  }

  public obterRanking(): Aluno[] {
    return [...this.alunos].sort((a, b) => {
      if (b.pontos !== a.pontos) return b.pontos - a.pontos;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }

  public exibirRanking(): void {
    console.log(`\n=== RANKING — ${this.nome} ===`);
    const ranking = this.obterRanking();
    if (ranking.length === 0) {
      console.log('Nenhum aluno cadastrado nesta turma.');
      return;
    }

    ranking.forEach((aluno, index) => {
      const pos = index + 1;
      const medalha = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : `${pos}º`;
      console.log(`${medalha.padEnd(4)} ${aluno.nome.padEnd(20)} ${aluno.pontos} pts (id: ${aluno.id})`);
    });
  }
}
