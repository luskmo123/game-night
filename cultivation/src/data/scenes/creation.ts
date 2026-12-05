// Character creation (CLAUDE.md §4), written from a child's ignorance (KNOWLEDGE §2).
// The narrator only uses words a reed-country child knows.
import { defineScene, goto, addNpc, makeName, freshName } from '../../engine/core';
import { say, chronicle, EPOCH_YEAR, dateText, type GameState, type Element } from '../../engine/state';
import { bell, weighted, rand, randInt, pick } from '../../engine/rng';
import { learnHere } from '../../engine/knowledge';
import { BACKGROUNDS, bgById } from '../backgrounds';
import { ROOT_WEIGHTS, ELEMENTS, MUTATED } from '../roots';

defineScene({
  id: 'create.name',
  enter: s => {
    say(s, 'WITHERED BONES', 'head', 'title');
    say(s, 'You are a child of the reed country, at the bottom of a poor county, in a dynasty whose emperor you will never see.');
    say(s, 'Sometimes, very rarely, a light crosses the sky above the marsh, and every grown-up drops to their knees. Nobody explains it. Nobody needs to.');
    say(s, 'What is your name?', 'sys');
  },
  input: { label: 'Your name', placeholder: 'e.g. Shen Mu', max: 24 },
  choices: () => [
    { id: 'ok', text: 'This is my name', run: (s, input) => { s.char.name = cleanName(input) || 'Nameless'; goto(s, 'create.sex'); } },
    { id: 'random', text: 'Let the village give me one', run: s => { s.char.name = makeName(s, rand(s) < 0.5 ? 'male' : 'female'); say(s, `They call you ${s.char.name}.`); goto(s, 'create.sex'); } },
  ],
});
const cleanName = (x?: string) => (x || '').replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);

defineScene({
  id: 'create.sex',
  enter: s => say(s, `${s.char.name}. A son or a daughter?`, 'sys'),
  choices: () => [
    { id: 'male', text: 'A son', run: s => { s.char.sex = 'male'; goto(s, 'create.birthplace'); } },
    { id: 'female', text: 'A daughter', run: s => { s.char.sex = 'female'; goto(s, 'create.birthplace'); } },
  ],
});

defineScene({
  id: 'create.birthplace',
  enter: s => say(s, 'Where were you born?', 'sys'),
  choices: () => [
    { id: 'reed', text: 'Ashen Reed Village, by the grey marsh', hint: 'Eighty households and a dike. Everyone knows everyone.', run: s => { s.char.birthplace = 'Ashen Reed Village'; goto(s, 'create.background'); } },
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
    { id: 'reincarnation', text: 'Reincarnation: be born again into the same world, which remembers you.', req: () => 'Requires: something the world has not shown you yet.', run: () => {} },
  ],
});

// ---------- the start of a life ----------
function begin(s: GameState) {
  const b = bgById(s.char.background), c = s.char;
  for (const k of ['comprehension', 'constitution', 'daoHeart', 'luck', 'sense'] as const) c.stats[k] = Math.max(5, Math.min(95, bell(s, 50, 14) + (b.stats[k] || 0)));
  c.martial = b.martial; c.learning = b.learning; c.coins = b.coins;
  c.maxHealth = 25 + Math.round(c.stats.constitution / 3); c.health = c.maxHealth;
  c.lifespan = 60 + randInt(s, 0, 8) + Math.round((c.stats.constitution - 50) / 10);
  c.roots = rollRoots(s);
  // born at year EPOCH, now twelve
  const birthMonth = randInt(s, 0, 11);
  s.flags.birthT = EPOCH_YEAR * 12 + birthMonth;
  s.t = s.flags.birthT + 12 * 12;
  c.ageMonths = 12 * 12;
  // the world's own calendar: the mountain people test the county's children in the 14th year
  s.world.testT = s.flags.birthT + 14 * 12 + randInt(s, 1, 4);
  s.world.ruinsT = s.flags.birthT + randInt(s, 18, 22) * 12 + randInt(s, 0, 11);   // the Sunken Ancestor Ruins first open (WORLD_BIBLE §7.3), then every 30 years
  const county = c.birthplace === 'Qingli County';
  s.location = county ? 'county' : 'village';
  // family
  const sur = c.name.split(' ')[0];
  for (const f of b.family) {
    const kin = ['father', 'mother', 'brother', 'sister'].includes(f.role);
    addNpc(s, f.role, f.sex, randInt(s, f.age[0], f.age[1]), f.trait, kin || f.role === 'friend',
      f.role === 'master' ? 'Old Gou' : kin && f.role !== 'mother' ? freshName(s, f.sex, sur) : undefined, f.role, s.location);
  }
  addNpc(s, 'sweetheart', c.sex === 'male' ? 'female' : 'male', 12, 'stubborn', false, undefined, 'sweetheart', s.location);
  const t = addNpc(s, 'teacher', 'male', 61, 'bitter', false, 'Teacher Cen', 'teacher', s.location); t.lifespan = 72;
  const bully = addNpc(s, 'bully', 'male', 15, 'cruel', false, `${pick(s, ['Zhou', 'Gao', 'Pei'])} Hu`, 'bully', s.location); bully.opinion = -10;
  // what a child of this family knows (learned by living: the act of being born and raised here)
  learnHere(s, 'world.dynasty', 'experience');
  learnHere(s, county ? 'place.qingli' : 'place.village', 'experience');
  if (!county) learnHere(s, 'place.qingli', 'conversation', { npcId: 'father' });
  learnHere(s, 'world.immortals', 'conversation', { npcId: 'grandmother' });
  learnHere(s, 'mystery.sky_saying', 'conversation', { npcId: 'grandmother' });
  learnHere(s, 'place.north', 'conversation', { npcId: 'grandmother' });
  learnHere(s, 'place.capital', 'conversation', { npcId: 'teacher' });
  ({
    farmer: () => learnHere(s, 'danger.wolves', 'conversation', { npcId: 'father' }),
    smith: () => learnHere(s, 'danger.seniors', 'experience'),
    orphan: () => { learnHere(s, 'danger.greed', 'experience'); learnHere(s, 'place.riverfork', 'conversation', { npcId: 'friend' }); },
    merchant: () => { learnHere(s, 'item.old_herbs', 'conversation', { npcId: 'father' }); learnHere(s, 'danger.pedlars', 'conversation', { npcId: 'father', trusted: true }); learnHere(s, 'place.riverfork', 'conversation', { npcId: 'father' }); },
    scholar: () => { learnHere(s, 'world.immortals', 'book', { itemId: 'old-almanac' }); learnHere(s, 'world.immortals_take', 'book', { itemId: 'county-annals' }); },
    hunter: () => learnHere(s, 'danger.wolves', 'experience'),
  } as Record<string, () => void>)[b.id]?.();
  // remember which entries came from childhood (and how sure), so the Journal can say so
  s.flags.childhood = Object.fromEntries(Object.values(s.knowledge.records).map(r => [r.id, r.status]));
  // what a child already knows goes into the Journal quietly, not into the story
  s.log = s.log.filter(l => l.k !== 'journal');
  for (const r of Object.values(s.knowledge.records)) r.seen = true;
  say(s, `${s.char.name}. Twelve years old.`, 'head', county ? 'county' : 'village');
  say(s, dateText(s.t), 'sys');
  chronicle(s, `Born in ${c.birthplace}, ${b.name.toLowerCase()}.`);
  goto(s, `open.${b.id}`);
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
