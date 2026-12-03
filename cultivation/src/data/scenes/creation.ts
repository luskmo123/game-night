// Character creation (CLAUDE.md §4). Each step is a text screen with a few choices.
import { defineScene, goto, addNpc, makeName } from '../../engine/core';
import { say, chronicle, EPOCH_YEAR, dateText, type GameState, type Element } from '../../engine/state';
import { bell, weighted, rand, randInt, pick } from '../../engine/rng';
import { BACKGROUNDS, bgById } from '../backgrounds';
import { ROOT_WEIGHTS, ELEMENTS, MUTATED } from '../roots';

defineScene({
  id: 'create.name',
  enter: s => {
    say(s, 'WITHERED BONES', 'head', 'title');
    say(s, 'Long ago the sky was wider. Now the qi of the world thins every year, and the people who can still drink it fight over the last of it like dogs over a bone.');
    say(s, 'You are not one of them. Not yet. You are a child in a reed village at the bottom of the weakest nation on a forgotten world.');
    say(s, 'What is your name?', 'sys');
  },
  input: { label: 'Your name', placeholder: 'e.g. Shen Mu', max: 24 },
  choices: () => [
    { id: 'ok', text: 'This is my name', run: (s, input) => { s.char.name = cleanName(input) || 'Nameless'; goto(s, 'create.sex'); } },
    { id: 'random', text: 'Let the village give me one', style: 'plain', run: s => { s.char.name = makeName(s, rand(s) < 0.5 ? 'male' : 'female'); say(s, `They call you ${s.char.name}.`); goto(s, 'create.sex'); } },
  ],
});
const cleanName = (x?: string) => (x || '').replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);

defineScene({
  id: 'create.sex',
  enter: s => say(s, `${s.char.name}. Are you a son or a daughter of the reed country?`, 'sys'),
  choices: () => [
    { id: 'male', text: 'A son', run: s => { s.char.sex = 'male'; goto(s, 'create.birthplace'); } },
    { id: 'female', text: 'A daughter', run: s => { s.char.sex = 'female'; goto(s, 'create.birthplace'); } },
  ],
});

defineScene({
  id: 'create.birthplace',
  enter: s => say(s, 'Qianyu is the smallest of the Nine Graded Nations: a Tier 9 country, where a Foundation cultivator is a great man and a Golden Core ancestor is a living god. Where were you born?', 'sys'),
  choices: () => [
    { id: 'reed', text: 'Ashen Reed Village, by the grey marsh', hint: 'Eighty households. The sect recruiters pass through every few years.', run: s => { s.char.birthplace = 'Ashen Reed Village'; goto(s, 'create.background'); } },
    { id: 'county', text: 'The back lanes of Qingli County town', hint: 'More people, more coin, more knives.', run: s => { s.char.birthplace = 'Qingli County'; goto(s, 'create.background'); } },
  ],
});

defineScene({
  id: 'create.background',
  enter: s => say(s, 'What family were you born into?', 'sys'),
  choices: () => BACKGROUNDS.map(b => ({
    id: b.id, text: `${b.name}: ${b.blurb}`, hint: `Cost: ${b.cost}`,
    run: (s: GameState) => { s.char.background = b.id; goto(s, 'create.mode'); },
  })),
});

defineScene({
  id: 'create.mode',
  enter: s => say(s, 'How does this life end?', 'sys'),
  choices: () => [
    { id: 'mortal', text: "Mortal's Path: when you die, you are dead. The save becomes a tomb.", run: s => { s.mode = 'mortal'; begin(s); } },
    { id: 'seeker', text: 'Dao Seeker: when you die, you may return to the moment before. (Easier; the save is marked.)', run: s => { s.mode = 'seeker'; begin(s); } },
    { id: 'reincarnation', text: 'Reincarnation: be born again in the same world, which remembers you.', req: () => 'Opens in a later chapter of the game.', run: () => {} },
  ],
});

// ---------- the start of a life ----------
function begin(s: GameState) {
  const b = bgById(s.char.background), c = s.char;
  // hidden stats
  for (const k of ['comprehension', 'constitution', 'daoHeart', 'luck', 'sense'] as const) c.stats[k] = Math.max(5, Math.min(95, bell(s, 50, 14) + (b.stats[k] || 0)));
  c.martial = b.martial; c.learning = b.learning; c.coins = b.coins;
  c.maxHealth = 25 + Math.round(c.stats.constitution / 3); c.health = c.maxHealth;
  c.lifespan = 60 + randInt(s, 0, 8) + Math.round((c.stats.constitution - 50) / 10);
  // spiritual roots are fixed at birth; nobody knows them until the test
  c.roots = rollRoots(s);
  // birth and age 12
  const birthMonth = randInt(s, 0, 11);
  s.t = EPOCH_YEAR * 12 + birthMonth + 12 * 12;
  c.ageMonths = 12 * 12;
  // family
  const sur = c.name.split(' ')[0];
  for (const f of b.family) {
    const kin = ['father', 'mother', 'brother', 'sister'].includes(f.role);
    const isParentWithName = kin && f.role !== 'mother';
    addNpc(s, f.role, f.sex, randInt(s, f.age[0], f.age[1]), f.trait, kin || f.role === 'friend',
      f.role === 'master' ? 'Old Gou' : isParentWithName ? makeName(s, f.sex, sur) : undefined, f.role);
  }
  // the people of the village every life meets
  addNpc(s, 'sweetheart', c.sex === 'male' ? 'female' : 'male', 12, 'stubborn', false, undefined, 'sweetheart');
  addNpc(s, 'teacher', 'male', 61, 'bitter', false, 'Teacher Cen', 'teacher');
  s.npcs.teacher.lifespan = 72;
  const bully = addNpc(s, 'bully', 'male', 15, 'cruel', false, `${pick(s, ['Zhou', 'Gao', 'Pei'])} Hu`, 'bully');
  bully.opinion = -10;
  s.location = 'village';
  say(s, `${s.char.name}. Twelve years old.`, 'head', s.char.birthplace === 'Qingli County' ? 'county' : 'village');
  say(s, introFor(s));
  say(s, dateText(s.t), 'sys');
  chronicle(s, `Born in ${c.birthplace}, ${b.name.toLowerCase()}.`);
  goto(s, 'village');
}

function rollRoots(s: GameState) {
  const kind = weighted(s, ROOT_WEIGHTS.map(r => ({ w: r.w * (r.v === 'none' ? 1 : 1 + (s.char.stats.luck - 50) / 200), v: r.v })));
  const n = { none: 0, five: 5, four: 4, three: 3, dual: 2, heavenly: 1, mutated: 1 }[kind];
  const pool = ELEMENTS.slice();
  const purity: Partial<Record<Element, number>> = {};
  if (kind === 'mutated') purity[pick(s, MUTATED)] = randInt(s, 80, 100);
  else for (let i = 0; i < n; i++) {
    const e = pool.splice(Math.floor(rand(s) * pool.length), 1)[0];
    purity[e] = kind === 'heavenly' ? randInt(s, 90, 100) : kind === 'dual' ? randInt(s, 45, 75) : kind === 'three' ? randInt(s, 25, 50) : randInt(s, 8, 30);
  }
  return { kind, purity };
}

function introFor(s: GameState) {
  const f = (r: string) => s.npcs[r];
  switch (s.char.background) {
    case 'farmer': return `Your father ${f('father').name} speaks maybe ten words a day. Your mother feeds four people from three mu of wet land. Your little brother eats faster than you do.`;
    case 'smith': return 'Old Gou wakes you before dawn with his foot. Your mother lives at the other end of the village and does not come to the forge. She cannot look at you.';
    case 'orphan': return `You do not remember your parents. You remember the shrine eaves, the dogs, and ${f('friend').name}, a girl two years younger who steals better than you do.`;
    case 'merchant': return `Your father ${f('father').name} counts coins at night with the door barred. Your elder sister ${f('sister').name} is about to be married to a county clerk for the family's sake. She hates it.`;
    case 'scholar': return `Your father ${f('father').name} coughs over the same three books. There are debts. Your mother mends clothes for the neighbours and never complains, which is worse.`;
    case 'hunter': return `Your father ${f('father').name} is fifty and still the best hunter in the marsh. Your mother died the winter you were four. The house smells of blood and smoke.`;
  }
  return '';
}
