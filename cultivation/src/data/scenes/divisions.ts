// Each sect's own inner division (Cold Pine has its seven peaks in sect-coldpine.ts):
//  · Crimson Furnace: the furnace hall you are put in, by how much you owe.
//  · Hollow Bell: the hall you are given to: chanting, bell-casting, or the lower hall.
//  · Black Silk: the trade Madam Gu gives you: taster, ledgers, puppets, or deliveries.
// They share one field, sect.peak (the division), so the rest of the game treats them alike.
import { defineScene, check, bump, stat, hurt, type ChoiceDef, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { addTaint, layerOf } from '../../engine/cultivation';
import { learnHere } from '../../engine/knowledge';
import { startFight } from '../../engine/combat';
import { after } from './flow';
import { stonesWord } from './foundation';

const back = (s: GameState, p = 0.25) => after(s, `sect:${s.sect!.id}`, p);
const months = (s: GameState) => s.t - (s.sect?.joinedT || s.t);
const recipes = (s: GameState): string[] => (s.flags.recipes ??= []);

// ---------- Crimson Furnace: the halls (by debt) ----------
export const HALL_NAME: Record<string, string> = { jade: 'Jade Hall', iron: 'Iron Hall', red: 'Red Hall' };
/** Where the ledger puts you. Reviewed every new year, when the interest is added. */
export function crimsonHall(s: GameState) {
  const d = s.sect?.debt || 0, before = s.sect!.peak;
  s.sect!.peak = d < 120 ? 'jade' : d < 250 ? 'iron' : 'red';
  if (before !== s.sect!.peak) say(s, `${nameOf(s, 'mao', 'Old Mao')} turns a page. "${HALL_NAME[s.sect!.peak]}," he says, and that is where you sleep from tonight.`, 'narr', s.sect!.peak === 'red' ? 'redhall' : undefined);
}
export const CRIMSON_HALL_ACTIONS: ChoiceDef[] = [
  { id: 'hall-jade', style: 'observe', text: 'Refine in the Jade Hall', show: s => s.sect?.peak === 'jade', hint: 'Clean work, for those who can pay. Recipes.', run: s => {
    s.flags.alchemy = (s.flags.alchemy || 0) + 3;
    say(s, pick(s, ['Jade furnaces, quiet and clean. Everyone here owes little and talks less.', 'You refine beside a clan daughter who never once looks at you. Her pills come out better. You watch her hands.']));
    if ((s.flags.alchemy || 0) >= 30 && !recipes(s).includes('purge') && check(s, stat(s, 'comprehension'), 55)) {
      recipes(s).push('purge'); say(s, 'A Jade Hall elder lets you copy one recipe, because you asked at the right moment: the white pill that "washes the ash out".', 'warm');
      learnHere(s, 'item.purge_pill', 'book', { itemId: 'recipe:purge' });
    }
    pass(s, 1); if (s.dead) return; back(s);
  } },
  { id: 'hall-iron', style: 'force', text: 'Carry ore up the mine road for the Iron Hall', show: s => s.sect?.peak === 'iron', hint: 'Pays down the debt. The mine road is where they sell people.', run: s => {
    say(s, pick(s, ['Ore baskets up the mine road all month. At the top, men in chains look at you as if measuring the fit.', 'A rockfall on the road. The apprentice in front of you is under it. You carry his basket the rest of the way, because someone has to.']));
    s.sect!.debt = Math.max(0, s.sect!.debt - 5); bump(s, 'constitution', chance(s, 0.2) ? 1 : 0);
    if (chance(s, 0.08)) { if (hurt(s, 12, 'Crushed on the mine road')) return; }
    pass(s, 1); if (s.dead) return; back(s);
  } },
  { id: 'hall-red', style: 'force', text: 'Work the red furnaces', show: s => s.sect?.peak === 'red', hint: 'Ten taels a month off your page. One furnace in five explodes.', run: s => {
    say(s, pick(s, ['The red furnaces run so hot the air bends. Your eyebrows are gone by the end of the week.', 'You feed a furnace whose last three keepers died. It does not explode. This month.']));
    s.sect!.debt = Math.max(0, s.sect!.debt - 10); s.flags.alchemy = (s.flags.alchemy || 0) + 2;
    if (chance(s, 0.2)) { say(s, 'The furnace two down from yours goes up with a sound like the sky breaking.', 'death', 'explode'); if (hurt(s, randInt(s, 12, 28), 'A red furnace explosion')) return; }
    if (!recipes(s).includes('vein') && chance(s, 0.15)) { recipes(s).push('vein'); say(s, 'In the ash after an explosion you find the dead keeper\'s notebook. The recipe for the pill "for the wall" is in it, half burned.', 'warm'); learnHere(s, 'item.vein_pill', 'book', { itemId: 'recipe:vein' }); }
    pass(s, 1); if (s.dead) return; back(s);
  } },
  { id: 'brew-purge', style: 'bargain', text: 'Refine the white pill from your recipe (adds 20 taels for herbs)', show: s => s.sect?.id === 'crimson' && recipes(s).includes('purge'), run: s => brew(s, 'purge', 20) },
  { id: 'brew-vein', style: 'bargain', text: 'Refine the pill "for the wall" from the burned recipe (adds 25 taels)', show: s => s.sect?.id === 'crimson' && recipes(s).includes('vein'), run: s => brew(s, 'vein', 25) },
];
function brew(s: GameState, id: 'purge' | 'vein', cost: number) {
  s.sect!.debt += cost; pass(s, 1); if (s.dead) return;
  if (check(s, (s.flags.alchemy || 0) + stat(s, 'comprehension') / 2, 60)) { s.char.pills[id] = (s.char.pills[id] || 0) + 1; say(s, 'One good pill out of the batch. The rest are ash. That is a good batch.'); }
  else say(s, `Ash. All of it. ${nameOf(s, 'mao', 'Old Mao')} writes the herbs down anyway.`);
  back(s, 0.2);
}

// ---------- Hollow Bell: the three halls ----------
const BELL_HALL: Record<string, string> = { chant: 'Chanting Hall', cast: 'Bell-Casting Hall', lower: 'lower hall' };
defineEvent({ id: 'hbHalls', scene: 'hb.halls', pool: 'sect:hollowbell', weight: 8, once: true, cond: s => !s.sect?.peak && months(s) >= 6 });
defineScene({
  id: 'hb.halls',
  enter: s => say(s, `${s.npcs.wu?.name || 'Sister Wu'} sits with you in the evening. "Every novice is given to a hall," she says. "The chanting, the casting, or below. You may tell me which you would like. I will tell you which you are."`),
  choices: () => [
    hallChoice('chant', 'The Chanting Hall', 'Two hundred voices. It washes things out of you.'),
    hallChoice('cast', 'The Bell-Casting Hall', 'Bronze, fire, and small bells that do more than ring.'),
    hallChoice('lower', 'The lower hall', 'You know what they do there. You think you know.'),
  ],
});
function hallChoice(id: string, text: string, hint: string): ChoiceDef {
  return { id, text, hint, style: id === 'lower' ? 'ruthless' : 'plain', run: s => {
    const got = check(s, stat(s, 'daoHeart') + (s.npcs.wu?.opinion || 0) / 2, 55) ? id : pick(s, ['chant', 'cast', 'lower']);
    s.sect!.peak = got;
    say(s, got === id ? `"Yes," she says. "The ${BELL_HALL[got]}."` : `"No," she says gently. "The ${BELL_HALL[got]}. You will understand later." You do not.`, 'narr', got === 'cast' ? 'bellcasting' : got === 'lower' ? 'lowerhall' : undefined);
    chronicle(s, `Was given to the ${BELL_HALL[got]} of Hollow Bell.`);
    pass(s, 1); if (s.dead) return; back(s, 0);
  } };
}
export const BELL_HALL_ACTIONS: ChoiceDef[] = [
  { id: 'hall-chant', style: 'mercy', text: 'Chant through the night in the Chanting Hall', show: s => s.sect?.peak === 'chant', hint: 'It takes a little of the grey with it.', run: s => {
    say(s, pick(s, ['By the third hour your voice is gone and something else is chanting with your mouth. It is not unpleasant.', 'Two hundred voices, one sound, all night. In the morning you feel washed, and smaller.']));
    addTaint(s, -2); bump(s, 'daoHeart', 1); s.sect!.contribution += 2;
    pass(s, 1); if (s.dead) return; back(s);
  } },
  { id: 'hall-cast', style: 'observe', text: 'Cast small bells in the Bell-Casting Hall', show: s => s.sect?.peak === 'cast', hint: 'One in three holds. A holding bell can stop anything for a breath.', run: s => {
    pass(s, 1); if (s.dead) return;
    if (check(s, stat(s, 'comprehension') + stat(s, 'sense') / 2, 60)) { s.char.talismans.bell = (s.char.talismans.bell || 0) + 1; say(s, `One bell out of the pour rings true: a thin note that makes your teeth ache. ${nameOf(s, 'kong', 'Brother Kong')} nods. "That one will hold."`); }
    else say(s, 'Cracked bronze. You melt it down and begin again.');
    s.sect!.contribution += 2; back(s);
  } },
  { id: 'hall-lower', style: 'ruthless', text: 'Assist in the lower hall', show: s => s.sect?.peak === 'lower', hint: 'You hold the straps. The bell does the rest.', run: s => {
    say(s, pick(s, ['A man who burned a village is strapped to the stone table. You hold his feet. The bell rings. Afterwards, something cold and thick flows up through the floor and into the monks, and into you.', 'A woman who poisoned her husband. She does not struggle. When the bell rings she says one word. You do not tell anyone what it was.']), 'narr', 'lowerhall');
    s.char.qi += 40 + layerOf(s) * 10; addTaint(s, 2); s.char.karma += 0.5; bump(s, 'sense', 1);
    learnHere(s, 'sect.hollowbell_souls', 'experience'); s.sect!.contribution += 4;
    pass(s, 1); if (s.dead) return; back(s);
  } },
];

// ---------- Black Silk: the trades ----------
const TRADE: Record<string, string> = { taster: 'taster', ledger: 'ledger-keeper', puppet: 'puppet-maker\'s helper', deliver: 'deliverer' };
defineEvent({ id: 'bsTrade', scene: 'bs.trade', pool: 'sect:blacksilk', weight: 8, once: true, cond: s => !s.sect?.peak && months(s) >= 6 });
defineScene({
  id: 'bs.trade',
  enter: s => say(s, `${s.npcs.gu?.name || 'Madam Gu'} pours tea. "Every apprentice in this house is given a trade," she says. "Tell me which you want, so I know what you are afraid of."`),
  choices: () => [
    tradeChoice('taster', 'The tasting table', 'Poison, every day, until it stops working on you.'),
    tradeChoice('ledger', 'The ledgers', 'Everyone\'s secrets, in your handwriting.'),
    tradeChoice('puppet', 'The puppet-maker\'s room', 'He needs hands. He uses everything else, too.'),
    tradeChoice('deliver', 'Deliveries', 'Gifts, to people who owe.'),
  ],
});
function tradeChoice(id: string, text: string, hint: string): ChoiceDef {
  return { id, text, hint, style: id === 'deliver' ? 'ruthless' : 'plain', run: s => {
    const got = check(s, (s.sect?.contribution || 0) + stat(s, 'luck') / 2, 50) ? id : pick(s, ['taster', 'ledger', 'puppet', 'deliver']);
    s.sect!.peak = got;
    say(s, got === id ? `"The ${TRADE[got]}," she says, as if she had always known.` : `"No," she says. "You will be a ${TRADE[got]}. What you want tells me what you should not be given."`);
    chronicle(s, `Was made a ${TRADE[got]} of the Black Silk house.`);
    pass(s, 1); if (s.dead) return; back(s, 0);
  } };
}
export const SILK_TRADE_ACTIONS: ChoiceDef[] = [
  { id: 'trade-ledger', style: 'observe', text: 'Keep the ledgers', show: s => s.sect?.peak === 'ledger', hint: 'Secrets pay. Some of them pay you.', run: s => {
    say(s, pick(s, ['A county magistrate\'s whole life on four pages. You could ruin him with one of them. You are not allowed to. Yet.', 'A steward from one of the mountain sects owes the house a great deal. You remember his name.']));
    s.char.learning = Math.min(100, s.char.learning + 2); s.sect!.contribution += 3;
    if (chance(s, 0.25)) { const n = randInt(s, 3, 8); s.char.stones += n; say(s, `A man you have a page on pays you ${n} stones to lose it. You lose a copy.`); s.char.karma += 0.25; }
    pass(s, 1); if (s.dead) return; back(s);
  } },
  { id: 'trade-puppet', style: 'ruthless', text: s => s.char.beast ? `Mend ${s.char.beast.name} in ${nameOf(s, 'nine', 'Uncle Nine')}'s room (3 ${stonesWord(s)}' worth of thread)` : `Help ${nameOf(s, 'nine', 'Uncle Nine')} with a body`, show: s => s.sect?.peak === 'puppet',
    req: s => s.char.beast && s.char.stones < 3 ? 'Requires: 3' : null, hint: 'He teaches by letting you watch. He lets you keep what you make.', run: s => {
      if (s.char.beast) { s.char.stones -= 3; s.char.beast.power += 10; say(s, `New thread in ${s.char.beast.name}'s joints. It moves better. It never blinks.`); }
      else {
        s.flags.puppetWork = (s.flags.puppetWork || 0) + 1;
        say(s, pick(s, ['You hold the lamp while he opens a dead man\'s arm and lays silk where the tendons were.', 'He lets you sew one hand by yourself. You do it badly. He unpicks it and lets you do it again.']));
        if (s.flags.puppetWork >= 4 && check(s, stat(s, 'comprehension') + stat(s, 'sense') / 2, 55)) {
          s.char.beast = { name: 'the quiet one', kind: 'puppet on silk threads', power: 40 + layerOf(s) * 5, bornT: s.t };
          say(s, `One morning, ${nameOf(s, 'nine', 'Uncle Nine')} puts a ring of threads on your finger and leaves. In the corner, the body you have been sewing for months stands up when you move your hand. It used to be a debtor. Now it is yours.`, 'death', 'puppet');
          s.char.karma += 1; chronicle(s, 'Was given a puppet made from a dead debtor.');
        }
      }
      pass(s, 1); if (s.dead) return; back(s);
    } },
  { id: 'trade-deliver', style: 'ruthless', text: 'Make a delivery for the house', show: s => s.sect?.peak === 'deliver', hint: 'A cup of tea for someone who owes. Sometimes they have guards.', run: s => {
    pass(s, 1); if (s.dead) return;
    if (chance(s, 0.3)) { say(s, 'This one is expecting you.'); startFight(s, 'bodyguard'); return; }
    say(s, pick(s, ['A cup of tea, left on a table in a tea house. You do not stay to see who drinks it.', 'A silk scarf, delivered with the house\'s compliments. The widow who receives it understands before you have finished bowing.']));
    s.char.stones += randInt(s, 3, 7); s.char.karma += 1; s.sect!.contribution += 5; learnHere(s, 'sect.blacksilk_devils', 'experience');
    back(s);
  } },
];
