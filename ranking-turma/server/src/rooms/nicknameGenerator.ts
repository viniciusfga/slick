// ─────────────────────────────────────────────────────────────────────────────
// nicknameGenerator.ts — Geração de apelidos aleatórios em português (backend)
// ─────────────────────────────────────────────────────────────────────────────

const ADJECTIVES = [
  'Veloz', 'Dourado', 'Ninja', 'Lunar', 'Azul', 'Feroz', 'Sábio',
  'Cósmico', 'Bravo', 'Místico', 'Ágil', 'Nobre', 'Selvagem',
  'Furioso', 'Sereno', 'Supremo', 'Oculto', 'Radiante', 'Lendário', 'Eterno',
];

const ANIMALS = [
  'Tigre', 'Raposa', 'Leão', 'Panda', 'Falcão', 'Lobo', 'Dragão',
  'Gato', 'Águia', 'Coelho', 'Urso', 'Cobra', 'Pantera', 'Lince',
  'Coruja', 'Javali', 'Grifo', 'Fênix', 'Shark', 'Touro',
];

/**
 * Gera um apelido aleatório único dentro de um conjunto de apelidos já usados.
 * Formato: "Animal Adjetivo" (ex: "Tigre Veloz").
 * Se todas as combinações estiverem esgotadas, adiciona um sufixo numérico.
 */
export function generateNickname(usedNicknames: Set<string>): string {
  // Embaralha as listas para variedade sem repetição imediata
  const animals = shuffle([...ANIMALS]);
  const adjectives = shuffle([...ADJECTIVES]);

  for (const animal of animals) {
    for (const adj of adjectives) {
      const candidate = `${animal} ${adj}`;
      if (!usedNicknames.has(candidate)) {
        return candidate;
      }
    }
  }

  // Fallback: todas as 400 combinações estão em uso (sala lotada extremamente)
  let n = 2;
  while (true) {
    const base = `${animals[0]} ${adjectives[0]} ${n}`;
    if (!usedNicknames.has(base)) return base;
    n++;
  }
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

