import { createAvatar } from '@dicebear/core';
import { adventurer, bottts } from '@dicebear/collection';

export type Cat = 'Meninos' | 'Meninas' | 'Animais' | 'Criaturas' | 'Robôs';
export type AvatarDef = { id: string; cat: Cat; bg: string; src?: string; emoji?: string };

const BG = ['#e21b3c', '#1368ce', '#d89e00', '#26890c', '#c77dff', '#ff7a00', '#0aa5a5', '#f15bb5'];
const bg = (i: number) => BG[i % BG.length];

const male = ['short01', 'short04', 'short05', 'short09', 'short12', 'short15', 'short16', 'short19'];
const female = ['long01', 'long04', 'long07', 'long10', 'long13', 'long16', 'long19', 'long22'];
const animals = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐨', '🐰', '🐶', '🐱', '🐧', '🐻'];
const creatures = ['🐲', '🦄', '👾', '👽', '👻', '🦖', '🐙', '🦉', '🧙', '🧛', '🧜', '🥷'];

export const AVATARS: AvatarDef[] = [
  ...male.map((h, i) => ({ id: `m-${i}`, cat: 'Meninos' as Cat, bg: bg(i),
    src: createAvatar(adventurer, { seed: `m${i}`, hair: [h] as any, earringsProbability: 0, featuresProbability: 0 }).toDataUri() })),
  ...female.map((h, i) => ({ id: `f-${i}`, cat: 'Meninas' as Cat, bg: bg(i + 3),
    src: createAvatar(adventurer, { seed: `f${i}`, hair: [h] as any, earringsProbability: 60 }).toDataUri() })),
  ...animals.map((e, i) => ({ id: `a-${i}`, cat: 'Animais' as Cat, bg: bg(i + 1), emoji: e })),
  ...creatures.map((e, i) => ({ id: `c-${i}`, cat: 'Criaturas' as Cat, bg: bg(i + 5), emoji: e })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `r-${i}`, cat: 'Robôs' as Cat, bg: bg(i + 2),
    src: createAvatar(bottts, { seed: `robo${i}` }).toDataUri() })),
];

export const CATS: Cat[] = ['Meninos', 'Meninas', 'Animais', 'Criaturas', 'Robôs'];
export const getAvatar = (id: string) => AVATARS.find(a => a.id === id) ?? AVATARS[0];

