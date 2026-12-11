import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { Turma } from './Turma.js';
import { Quiz } from './Quiz.js';

const rl = createInterface({ input, output });

const turmas: Turma[] = [];
const quizzes: Quiz[] = [];
let proximoTurmaId = 1;
let proximoQuizId = 1;
let turmaAtiva: Turma;

function carregarDadosExemplo(): void {
  const t1 = new Turma(proximoTurmaId++, '3º Ano A');
  t1.adicionarAluno('Ana Silva', 150);
  t1.adicionarAluno('Bruno Costa', 200);
  t1.adicionarAluno('Carla Souza', 100);
  turmas.push(t1);
  turmaAtiva = t1;

  const q1 = new Quiz(proximoQuizId++, 'Conhecimentos Gerais');
  q1.adicionarPergunta(
    'Qual é a capital do Brasil?',
    ['Rio de Janeiro', 'Brasília', 'São Paulo', 'Salvador'],
    1,
    100
  );
  q1.adicionarPergunta(
    'Quanto é 7 x 8?',
    ['54', '56', '58', '64'],
    1,
    100
  );
  q1.adicionarPergunta(
    'Qual planeta é conhecido como Planeta Vermelho?',
    ['Vênus', 'Júpiter', 'Marte', 'Saturno'],
    2,
    100
  );
  quizzes.push(q1);
}

async function perguntar(texto: string): Promise<string> {
  return (await rl.question(texto)).trim();
}

async function menuTurmas(): Promise<void> {
  console.log('\n--- TURMAS ---');
  turmas.forEach((t) => {
    const ativa = t.id === turmaAtiva.id ? ' (ativa)' : '';
    console.log(`[${t.id}] ${t.nome} — ${t.listarAlunos().length} aluno(s)${ativa}`);
  });
  console.log('\n1. Criar nova turma');
  console.log('2. Selecionar turma ativa');
  console.log('0. Voltar');

  const op = await perguntar('Escolha: ');
  if (op === '1') {
    const nome = await perguntar('Nome da turma: ');
    if (!nome) {
      console.log('Nome inválido.');
      return;
    }
    const nova = new Turma(proximoTurmaId++, nome);
    turmas.push(nova);
    turmaAtiva = nova;
    console.log(`Turma "${nova.nome}" criada e definida como ativa!`);
  } else if (op === '2') {
    const id = Number(await perguntar('ID da turma: '));
    const encontrada = turmas.find((t) => t.id === id);
    if (!encontrada) {
      console.log('Turma não encontrada.');
      return;
    }
    turmaAtiva = encontrada;
    console.log(`Turma ativa alterada para "${turmaAtiva.nome}".`);
  }
}

async function menuAlunos(): Promise<void> {
  console.log(`\n--- ALUNOS (${turmaAtiva.nome}) ---`);
  turmaAtiva.exibirRanking();
  console.log('\n1. Adicionar aluno');
  console.log('2. Adicionar pontos');
  console.log('3. Remover pontos');
  console.log('4. Remover aluno');
  console.log('0. Voltar');

  const op = await perguntar('Escolha: ');
  if (op === '1') {
    const nome = await perguntar('Nome do aluno: ');
    if (!nome) {
      console.log('Nome inválido.');
      return;
    }
    const aluno = turmaAtiva.adicionarAluno(nome);
    console.log(`Aluno adicionado: ${aluno.toString()}`);
  } else if (op === '2' || op === '3') {
    const id = Number(await perguntar('ID do aluno: '));
    const aluno = turmaAtiva.buscarAlunoPorId(id);
    if (!aluno) {
      console.log('Aluno não encontrado.');
      return;
    }
    const valor = Number(await perguntar('Quantidade de pontos: '));
    if (!Number.isFinite(valor) || valor <= 0) {
      console.log('Valor inválido.');
      return;
    }
    if (op === '2') {
      aluno.adicionarPontos(valor);
      console.log(`+${valor} pts para ${aluno.nome}. Total: ${aluno.pontos} pts.`);
    } else {
      aluno.removerPontos(valor);
      console.log(`-${valor} pts para ${aluno.nome}. Total: ${aluno.pontos} pts.`);
    }
  } else if (op === '4') {
    const id = Number(await perguntar('ID do aluno a remover: '));
    const removido = turmaAtiva.removerAluno(id);
    console.log(removido ? 'Aluno removido.' : 'Aluno não encontrado.');
  }
}

async function criarQuiz(): Promise<void> {
  const titulo = await perguntar('Título do quiz: ');
  if (!titulo) {
    console.log('Título inválido.');
    return;
  }
  const quiz = new Quiz(proximoQuizId++, titulo);

  while (true) {
    const enunciado = await perguntar('\nEnunciado da pergunta (ou ENTER para finalizar): ');
    if (!enunciado) break;

    const alternativas: string[] = [];
    for (let i = 0; i < 4; i++) {
      const alt = await perguntar(`Alternativa ${i + 1}: `);
      if (alt) alternativas.push(alt);
    }

    if (alternativas.length < 2) {
      console.log('Informe pelo menos 2 alternativas.');
      continue;
    }

    const corretaNum = Number(await perguntar(`Número da alternativa correta (1-${alternativas.length}): `));
    const pontos = Number(await perguntar('Pontos da pergunta (padrão 100): ')) || 100;

    try {
      quiz.adicionarPergunta(enunciado, alternativas, corretaNum - 1, pontos);
      console.log('Pergunta adicionada!');
    } catch (err) {
      console.log(`Erro: ${(err as Error).message}`);
    }
  }

  if (quiz.listarPerguntas().length === 0) {
    console.log('Quiz cancelado (nenhuma pergunta adicionada).');
    return;
  }

  quizzes.push(quiz);
  console.log(`Quiz "${quiz.titulo}" criado com ${quiz.listarPerguntas().length} pergunta(s)!`);
}

async function jogarQuiz(): Promise<void> {
  if (quizzes.length === 0) {
    console.log('Nenhum quiz cadastrado.');
    return;
  }
  const alunos = turmaAtiva.listarAlunos();
  if (alunos.length === 0) {
    console.log('Cadastre pelo menos um aluno na turma ativa antes de jogar.');
    return;
  }

  console.log('\nQuizzes disponíveis:');
  quizzes.forEach((q) => console.log(`[${q.id}] ${q.titulo} (${q.listarPerguntas().length} perguntas)`));
  const quizId = Number(await perguntar('ID do quiz: '));
  const quiz = quizzes.find((q) => q.id === quizId);
  if (!quiz) {
    console.log('Quiz não encontrado.');
    return;
  }

  console.log(`\nAlunos de ${turmaAtiva.nome}:`);
  alunos.forEach((a) => console.log(a.toString()));
  const alunoId = Number(await perguntar('ID do aluno que vai jogar: '));
  const aluno = turmaAtiva.buscarAlunoPorId(alunoId);
  if (!aluno) {
    console.log('Aluno não encontrado.');
    return;
  }

  console.log(`\n=== INICIANDO QUIZ: ${quiz.titulo} (Jogador: ${aluno.nome}) ===`);
  let acertos = 0;
  let pontosTotais = 0;
  const perguntas = quiz.listarPerguntas();

  for (let i = 0; i < perguntas.length; i++) {
    const p = perguntas[i];
    console.log(`\nPergunta ${i + 1}/${perguntas.length} (${p.pontos} pts): ${p.enunciado}`);
    p.alternativas.forEach((alt, idx) => console.log(`  ${idx + 1}) ${alt}`));

    const resp = Number(await perguntar('Sua resposta: ')) - 1;
    const resultado = quiz.responder(i, resp, aluno);

    if (resultado.acertou) {
      acertos++;
      pontosTotais += resultado.pontosGanhos;
      console.log(`✅ Correto! +${resultado.pontosGanhos} pts`);
    } else {
      console.log(`❌ Errado! Resposta correta: ${resultado.respostaCorreta}`);
    }
  }

  console.log(`\n=== FIM DO QUIZ ===`);
  console.log(`Acertos: ${acertos}/${perguntas.length} | Pontos ganhos: +${pontosTotais} | Total de ${aluno.nome}: ${aluno.pontos} pts`);
  turmaAtiva.exibirRanking();
}

async function menuQuizzes(): Promise<void> {
  console.log('\n--- QUIZZES ---');
  if (quizzes.length === 0) {
    console.log('Nenhum quiz cadastrado.');
  } else {
    quizzes.forEach((q) => console.log(`[${q.id}] ${q.titulo} (${q.listarPerguntas().length} perguntas)`));
  }
  console.log('\n1. Jogar quiz');
  console.log('2. Criar novo quiz');
  console.log('0. Voltar');

  const op = await perguntar('Escolha: ');
  if (op === '1') {
    await jogarQuiz();
  } else if (op === '2') {
    await criarQuiz();
  }
}

async function main(): Promise<void> {
  carregarDadosExemplo();
  console.log('=========================================');
  console.log('   RANKING DA TURMA — VERSÃO TERMINAL    ');
  console.log('=========================================');

  while (true) {
    console.log(`\nTurma ativa: ${turmaAtiva.nome}`);
    console.log('1. Ver ranking da turma');
    console.log('2. Gerenciar alunos');
    console.log('3. Gerenciar turmas');
    console.log('4. Quizzes (jogar / criar)');
    console.log('0. Sair');

    const opcao = await perguntar('\nEscolha uma opção: ');
    switch (opcao) {
      case '1':
        turmaAtiva.exibirRanking();
        break;
      case '2':
        await menuAlunos();
        break;
      case '3':
        await menuTurmas();
        break;
      case '4':
        await menuQuizzes();
        break;
      case '0':
        console.log('Até logo!');
        rl.close();
        return;
      default:
        console.log('Opção inválida.');
    }
  }
}

main().catch((err) => {
  console.error('Erro inesperado:', err);
  rl.close();
  process.exit(1);
});
