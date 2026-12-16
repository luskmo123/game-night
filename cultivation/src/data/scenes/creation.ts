// Character creation (CLAUDE.md §4), written from a child's ignorance (KNOWLEDGE §2).
// The narrator only uses words a reed-country child knows.
import { defineScene, goto, addNpc, makeName, freshName } from '../../engine/core';
import { say, chronicle, EPOCH_YEAR, dateText, yearOf, monthOf, type GameState, type Element } from '../../engine/state';
import { bell, weighted, rand, randInt, pick } from '../../engine/rng';
import { learnHere, computeStatus } from '../../engine/knowledge';
import { KNOW } from '../knowledge';
import { BACKGROUNDS, bgById } from '../backgrounds';
import { FATE, type FateDef } from '../fates';
import { ROOT_WEIGHTS, ELEMENTS, MUTATED } from '../roots';
import { echoIn } from '../../engine/echoes';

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
    { id: 'random', text: 'Let the village give me one', run: s => { s.flags.villageName = true; s.char.name = makeName(s, rand(s) < 0.5 ? 'male' : 'female'); say(s, `They call you ${s.char.name}.`); goto(s, 'create.sex'); } },
  ],
});
/** A cradle chosen by fate (or picked from the cradles): where, and into what family (update 058). */
function byFate(s: GameState) {
  const f = s.flags.fate as { place: 'reed' | 'county'; background: string } | undefined;
  if (!f || !BACKGROUNDS.some(b => b.id === f.background)) return false;
  s.char.birthplace = f.place === 'county' ? 'Qingli County' : 'Ashen Reed Village'; s.char.background = f.background;
  begin(s); return true;
}
const cleanName = (x?: string) => (x || '').replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);

defineScene({
  id: 'create.sex',
  enter: s => say(s, `${s.char.name}. A son or a daughter?`, 'sys'),
  choices: () => [
    { id: 'male', text: 'A son', run: s => { s.char.sex = 'male'; byFate(s) || goto(s, 'create.birthplace'); } },
    { id: 'female', text: 'A daughter', run: s => { s.char.sex = 'female'; byFate(s) || goto(s, 'create.birthplace'); } },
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
    run: (s: GameState) => { s.char.background = b.id; if (s.flags.modeChosen) begin(s); else goto(s, 'create.mode'); },
  })),
});

defineScene({
  id: 'create.mode',
  enter: s => say(s, 'How does this life end?', 'sys'),
  choices: () => [
    { id: 'regression', text: 'Regression: when you die, your soul is washed back to the beginning, and lives again.', run: s => { s.mode = 'regression'; begin(s); } },
    { id: 'mortal', text: "Mortal's Path: one life. When you die, you are dead.", run: s => { s.mode = 'mortal'; begin(s); } },
  ],
});

// ---------- the start of a life ----------
function begin(s: GameState) {
  const b = bgById(s.char.background), c = s.char;
  const gifts = (s.flags.gifts || {}) as Record<string, number>;
  for (const k of ['comprehension', 'constitution', 'daoHeart', 'luck', 'sense'] as const) c.stats[k] = Math.max(5, Math.min(95, bell(s, 50, 14) + (b.stats[k] || 0) + 2 * Math.min(3, gifts.bones || 0)));   // Old Bones (update 058)
  c.martial = b.martial; c.learning = b.learning; c.coins = b.coins;
  c.maxHealth = 25 + Math.round(c.stats.constitution / 3); c.health = c.maxHealth;
  c.lifespan = 60 + randInt(s, 0, 8) + Math.round((c.stats.constitution - 50) / 10) + 5 * Math.min(2, gifts.hardy || 0);   // Hardy Vessel (update 058)
  c.roots = rollRoots(s);
  bornFates(s);   // fates from the Wheel (update 059): after every roll, so the dice of the birth stay the same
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
  // who this life was born as, so the soul can return as them (update 058)
  s.flags.birth = { seed: s.seed, name: c.name, sex: c.sex, place: county ? 'county' : 'reed', background: b.id, ...(s.flags.villageName ? { village: true } : {}) };
  heldMemories(s);
  // Return as myself: the birth was replayed with its old dice; from here on the dice are new (REGRESSION.md §7, §9)
  if (s.flags.reseed) { const n = s.flags.reseed >>> 0; s.rng = n; s.seed = n; s.id = `life-${n.toString(36)}`; delete s.flags.reseed; }
  goto(s, `open.${b.id}`);
}
/** What the soul refused to forget comes back as dreams (REGRESSION.md §5): a rumour, or something believed with Clear
 *  Remembering. Source 'past_life', which never confirms anything by itself. */
function heldMemories(s: GameState) {
  const held = (s.flags.held || []) as { id: string; believed: boolean }[];
  delete s.flags.held;
  let came = 0;
  for (const h of held) {
    const def = KNOW[h.id]; if (!def) continue;
    const k = s.knowledge, when = { year: yearOf(s.t), month: monthOf(s.t) };
    const rec = k.records[h.id] || { id: h.id, status: 'rumor' as const, sources: [], firstLearned: when, lastUpdated: when, seen: false };
    rec.sources.push({ type: 'past_life', actionId: 'rebirth', year: when.year, month: when.month, ...(h.believed ? { trusted: true } : {}) });
    if (rec.status !== 'false' && rec.status !== 'confirmed') rec.status = computeStatus(def, rec.sources);
    rec.seen = false; rec.lastUpdated = when; k.records[h.id] = rec; came++;
  }
  if (came) s.flags.heldN = came;
  if (came) say(s, came === 1 ? 'Some nights you dream of a thing you have never seen. In the morning it is still there.' : 'Some nights you dream of things you have never seen. In the morning a few of them are still there.');
  echoesAtBirth(s);
}
/** The echoes of past lives (step 2d, engine/echoes.ts): the places of the Map of Dreams come back as rumours (only
 *  walking there confirms them; held memories already there are left alone); the Face That Killed You, as a line. */
function echoesAtBirth(s: GameState) {
  const e = echoIn(s); if (!e) return;
  const when = { year: yearOf(s.t), month: monthOf(s.t) };
  let dreamt = 0;
  for (const id of e.places || []) {
    if (!KNOW[id] || s.knowledge.records[id]) continue;
    s.knowledge.records[id] = { id, status: 'rumor', sources: [{ type: 'past_life', actionId: 'rebirth', year: when.year, month: when.month }], firstLearned: when, lastUpdated: when, seen: false };
    dreamt++;
  }
  if (dreamt) say(s, dreamt === 1 ? 'You dream of a road you have never walked, to a place you could not name. You could find it on a map, maybe.' : 'You dream of roads you have never walked, to places you could not name. You could find some of them on a map, maybe.');
  if (e.killer) say(s, `And some nights you dream the same thing, over and over, until you wake up shouting: ${e.killer.cause.replace(/\.$/, '').toLowerCase()}.`);
}

/** Fates the soul brought from the Wheel: the root you are born with, the body, the purse (REGRESSION.md §14). */
function bornFates(s: GameState) {
  const c = s.char;
  for (const { id, stars } of (s.flags.fates || []) as { id: string; stars: number }[]) {
    const f = FATE[id]; if (!f) continue;
    const n = Math.max(1, Math.min(3, stars));
    if (f.root) { c.roots = rootOfKind(f.root, n); }
    if (f.stat && f.bonus) c.stats[f.stat] = Math.min(95, c.stats[f.stat] + f.bonus[n - 1]);
    if (f.stat2 && f.bonus) c.stats[f.stat2] = Math.min(95, c.stats[f.stat2] + f.bonus[n - 1]);
    if (f.years) c.lifespan += f.years[n - 1];
    if (f.skill && f.bonus) c[f.skill] = Math.min(100, c[f.skill] + f.bonus[n - 1]);
    if (f.coins) c.coins += f.coins[n - 1];
    if (f.page && !s.flags.tornPage) { s.flags.tornPage = true; c.items.push('A torn page'); }   // folded into the wall of your house
    if (f.taint) c.taint = Math.min(100, (c.taint || 0) + f.taint);                            // the catch
  }
  if (s.flags.fates?.some((f: { id: string }) => FATE[f.id]?.stat === 'constitution')) c.maxHealth = c.health = 25 + Math.round(c.stats.constitution / 3);
}
/** A root of a given kind, its purity a little higher for each star (no dice: the fate decides). */
function rootOfKind(kind: NonNullable<FateDef['root']>, stars: number): GameState['char']['roots'] {
  const up = 5 * stars, els = ELEMENTS.slice();
  const p = (base: number) => Math.min(100, base + up);
  if (kind === 'mutated') return { kind, purity: { [MUTATED[0]]: p(85) } };
  const n = { five: 5, four: 4, three: 3, dual: 2, heavenly: 1 }[kind];
  const base = { five: 18, four: 22, three: 38, dual: 60, heavenly: 92 }[kind];
  return { kind, purity: Object.fromEntries(els.slice(0, n).map(e => [e, p(base)])) };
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
