// Every picture the game asks for exists, and every picture made is used somewhere.
import { describe, it, expect } from 'vitest';
import { PORTRAITS } from '../src/data/portraits';
import prompts from '../tools/image-prompts.json';

const code = Object.values(import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>).join('\n');
const files = new Set(Object.keys(import.meta.glob('../public/img/*.webp')).map(p => p.replace(/^.*\/(.+)\.webp$/, '$1')));
const asked = new Set<string>([
  ...[...code.matchAll(/'(?:narr|head|warm|death|sys)', '([a-z][a-z-]*)'\)/g)].map(m => m[1]),
  ...[...code.matchAll(/\bimg: '([a-z][a-z-]*)'/g)].map(m => m[1]),
  ...[...PORTRAITS].map(id => `npc-${id}`),
]);
const made = (prompts as { images: { id: string }[] }).images.map(i => i.id);

describe('pictures', () => {
  it('every picture a scene asks for has a file', () => {
    expect([...asked].filter(id => !files.has(id))).toEqual([]);
  });
  it('every picture that was made is shown somewhere', () => {
    expect(made.filter(id => !asked.has(id) && !code.includes(`'${id}'`))).toEqual([]);
  });
});
