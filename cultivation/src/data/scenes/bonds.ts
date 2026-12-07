// BONDS (update 020). Marriage or dao companionship with anyone, any gender, as many as will each say yes;
// sworn siblings; a master; disciples of your own. Every bond is asked for, and can be refused. The ones you
// already have feel every new one. Reached from the person screen (people.ts), and sometimes they ask you.
import { regardOf } from '../../engine/standing';
import { defineScene, goto, check, coins, remember, stat, living } from '../../engine/core';
import { say, chronicle, ageYears, type GameState, type Npc } from '../../engine/state';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore, cultivate, monthlyGain } from '../../engine/cultivation';
import { spouses } from './home';
import { after } from './flow';

const who = (s: GameState) => s.npcs[s.scene.data!.id];
const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const back = (s: GameState) => after(s, poolOf(s), 0);
const toTalk = (s: GameState) => goto(s, 'p.talk', { id: s.scene.data!.id });
const ageOf = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
const myLayer = (s: GameState) => (inFoundation(s) || inCore(s) ? 16 + s.char.stage : layerOf(s));
const theirLayer = (n: Npc) => n.layer || 0;
export const bondsOf = (n: Npc) => ((n as any).bonds || []) as string[];
const addBond = (n: Npc, b: string) => { (n as any).bonds = [...new Set([...bondsOf(n), b])]; };
const blood = (n: Npc) => n.family && !['spouse'].includes(n.role) && !bondsOf(n).includes('sworn');
const cultivators = (s: GameState, n: Npc) => myLayer(s) >= 1 && theirLayer(n) >= 1;
const isSpouse = (n: Npc) => n.role === 'spouse';

/** Would they marry you? A reason if not. */
export function marryRefusal(s: GameState, n: Npc): string | null {
  if ((n as any).partner) return `${n.name} looks down at ${n.sex === 'female' ? 'her' : 'his'} hands. "I am married," ${n.name} says. "To ${(n as any).partner}. You know that."`;
  if (regardOf(s, n) < 60) return `${n.name} likes you. That is not the same thing.`;
  if ((s.flags[`heart:${n.id}`] || 0) < 2) return `${n.name} looks at you, surprised. "I never thought of you that way," ${n.name} says. Not yet, perhaps.`;
  if (theirLayer(n) >= myLayer(s) + 6) return `${n.name} smiles, kindly, the way one smiles at a child. "Your life is a candle," ${n.name} says. "Mine is not."`;
  const others = spouses(s).filter(x => x.id !== n.id);
  if (others.length && regardOf(s, n) < 75 + others.length * 5) return `"And ${others[0].name}?" ${n.name} asks. "No. I will not be one of several."`;
  return null;
}

defineScene({
  id: 'p.bond',
  choices: s => {
    const n = who(s), adult = ageOf(s, n) >= 16 && ageYears(s) >= 16;
    const dao = cultivators(s, n);
    return [
      { id: 'marry', style: 'mercy', text: dao ? `Ask ${n.name} to walk the path with you, as your dao companion` : `Ask ${n.name} to marry you`, show: () => adult && !isSpouse(n) && !blood(n) && n.role !== 'former spouse',
        hint: spouses(s).length ? `You are already married. ${spouses(s).map(x => x.name).join(' and ')} will hear of it.` : 'They have to say yes.', run: s => {
          const n = who(s), no = marryRefusal(s, n);
          if (no) { say(s, no); remember(s, n, 'asked me to marry', no.includes('That is not the same') ? -2 : 0); toTalk(s); return; }
          goto(s, 'b.wed', { id: n.id, dao: cultivators(s, n) });
        } },
      { id: 'sworn', style: 'mercy', text: `Ask ${n.name} to swear to be your ${n.sex === 'female' ? 'sister' : 'brother'}`, show: () => adult && !bondsOf(n).includes('sworn') && !blood(n) && !isSpouse(n), hint: 'Incense, wine, blood, and an oath. Forever.', run: s => {
        const n = who(s);
        if (regardOf(s, n) < 65) { say(s, `"We are not there yet," ${n.name} says.`); toTalk(s); return; }
        addBond(n, 'sworn'); n.family = true; remember(s, n, 'swore an oath with me', 15, 6);
        say(s, `You kneel together before three sticks of incense. You each cut a thumb and let the blood fall into one bowl of wine, and drink half each. "Same day, same month, same year," you say, together. You do not know who taught you the words.`, 'warm', 'oath');
        chronicle(s, `Swore to be ${n.name}'s ${n.sex === 'female' ? 'sister' : 'brother'}.`); back(s);
      } },
      { id: 'master', style: 'plain', text: `Ask ${n.name} to take you as a disciple`, show: () => theirLayer(n) >= myLayer(s) + 3 && myLayer(s) >= 1 && !s.flags.master && !bondsOf(n).includes('disciple'), hint: 'A master is a mountain on your back and at your back.', run: s => {
        const n = who(s);
        if (regardOf(s, n) < 55 || !check(s, stat(s, 'comprehension') + regardOf(s, n) / 2, 70)) { say(s, `${n.name} looks at you for a long time. "No," ${n.name} says. "Not yet. Perhaps not ever."`); remember(s, n, 'asked to be my disciple', 1); toTalk(s); return; }
        addBond(n, 'master'); s.flags.master = n.id; remember(s, n, 'became my disciple', 10, 5);
        say(s, `You kowtow nine times. ${n.name} lets you, all nine, and then lifts you up by one elbow. "Then you are mine," ${n.name} says, "and your mistakes are mine. Do not make many."`, 'warm', 'kowtow');
        chronicle(s, `Became ${n.name}'s disciple.`); back(s);
      } },
      { id: 'disciple', style: 'plain', text: `Take ${n.name} as your disciple`, show: () => myLayer(s) >= theirLayer(n) + 3 && myLayer(s) >= 6 && ageOf(s, n) < ageYears(s) && !bondsOf(n).includes('disciple') && s.flags.master !== n.id, hint: ageOf(s, n) < 12 ? 'A child. You would be raising them, not only teaching.' : 'Someone to pass it on to. Someone to fail.', run: s => {
        const n = who(s), child = ageOf(s, n) < 12;
        // children attach quickly; grown people have to be won
        if (regardOf(s, n) < (child ? 20 : 40)) { say(s, child ? `${n.name} hides behind the nearest grown-up and will not come out.` : `${n.name} does not want to be yours.`); toTalk(s); return; }
        addBond(n, 'disciple'); n.layer = Math.max(n.layer || 0, 0.3); n.growth = Math.min(1, (n.growth || 0.3) + 0.25 + (child ? 0.05 : 0));
        say(s, child
          ? `${n.name} kowtows the way children do, bottom in the air, forehead nowhere near the floor. You will be raising ${n.name} as much as teaching: rice, a coat, letters, and only then the breath. That is how it has always been done.`
          : `${n.name} kneels and kowtows, badly, too fast. You let it pass. Tomorrow you will teach the breath. Today, you teach how to kneel.`, 'warm', 'kowtow');
        chronicle(s, `Took ${n.name} as my disciple.`); back(s);
      } },
      { id: 'together', style: 'force', text: `Cultivate together with ${n.name} (a season)`, show: () => isSpouse(n) && cultivators(s, n) && !!s.char.manual, hint: 'Two breaths, one rhythm. Faster for both.', run: s => {
        const n = who(s); say(s, `You sit back to back with ${n.name} for a season. Somewhere in the second month your breath and ${n.name}'s become one breath.`, 'warm');
        cultivate(s, 3, monthlyGain(s) * 3 * 0.4); if (s.dead) return; n.layer = Math.min(20, (n.layer || 1) + 0.25); remember(s, n, 'cultivated together', 3, 2); back(s);
      } },
      { id: 'end', style: 'withdraw', text: `End your marriage to ${n.name}`, show: () => isSpouse(n), hint: 'It cannot be undone.', run: s => {
        const n = who(s); n.role = 'former spouse'; n.family = false; remember(s, n, 'ended our marriage', -35, 6);
        if (!spouses(s).length) delete s.flags.married;
        say(s, `You say it in the morning, in the kitchen, plainly. ${n.name} does not cry until you have gone.`, 'death'); chronicle(s, `Ended my marriage to ${n.name}.`); back(s);
      } },
      { id: 'back', text: 'Not now', run: s => toTalk(s) },
    ];
  },
});

defineScene({
  id: 'b.wed',
  enter: s => { const n = who(s); say(s, `"Yes," ${n.name} says, very simply, as if you had asked about the weather. Then ${n.name} looks away, and you see ${n.name}'s hands are shaking too.`, 'warm', 'marriage'); },
  choices: s => [
    { id: 'tables', style: 'mercy', text: 'Three tables and borrowed bowls (20 copper)', req: s => s.char.coins < 20 ? 'Requires: 20 copper' : null, run: s => { coins(s, -20); wed(s, 'Three tables and borrowed bowls. Everybody you know, which is not many.'); } },
    { id: 'feast', style: 'bargain', text: 'A feast the whole place will remember (80 copper)', req: s => s.char.coins < 80 ? 'Requires: 80 copper' : null, run: s => { coins(s, -80); wed(s, 'Red paper on every door, a hired drum, a whole roast pig. People who do not like either of you come, and eat, and wish you well, and mean it for one night.'); } },
    { id: 'quiet', style: 'withdraw', text: s.scene.data!.dao ? 'No ceremony: an oath under the sky' : 'No ceremony: a bowl of wine under the willow', run: s => { wed(s, s.scene.data!.dao ? 'You swear it under the open sky, with nobody but the sky to hear it. That is enough. For cultivators, the sky is the only witness that counts.' : 'A bowl of wine under the willow, shared, and that is that.'); } },
  ],
});
function wed(s: GameState, line: string) {
  const n = who(s), dao = s.scene.data!.dao, others = spouses(s).filter(x => x.id !== n.id);
  say(s, line, 'warm');
  n.role = 'spouse'; n.family = true; s.flags.married = true; if (dao) addBond(n, 'dao'); if (!s.sect) n.place = s.location;
  remember(s, n, dao ? 'became my dao companion' : 'married me', 30, 6);
  chronicle(s, dao ? `Took ${n.name} as my dao companion.` : `Married ${n.name}.`);
  for (const o of others) {
    remember(s, o, `brought ${n.name} home`, -15, 5);
    if (o.opinion < 0) { o.role = 'former spouse'; o.family = false; say(s, `${o.name} packs a bundle the same night and goes back to ${o.sex === 'female' ? 'her' : 'his'} family. ${o.name} does not say goodbye.`, 'death'); chronicle(s, `${o.name} left me.`); }
    else say(s, `${o.name} is polite to ${n.name} at the table. Very polite.`);
  }
  pass(s, 1); if (s.dead) return; back(s);
}

// ---------- they ask you ----------
const suitor = (s: GameState) => living(s, n => n.met && n.place === s.location && !isSpouse(n) && !blood(n) && n.role !== 'former spouse' && ageOf(s, n) >= 16 && regardOf(s, n) >= 80 && (s.flags[`heart:${n.id}`] || 0) >= 3 && !s.flags[`asked:${n.id}`])[0];
for (const pool of ['village', 'riverfork', 'capital', 'blackmarsh', 'heng', 'wuya', 'isles', 'sunfall', 'moling'])
  defineEvent({ id: `bAsk:${pool}`, scene: 'b.ask', pool, weight: 4, cooldown: 24, cond: s => ageYears(s) >= 16 && !!suitor(s) });
defineScene({
  id: 'b.ask',
  enter: s => { const n = suitor(s)!; s.scene.data = { id: n.id, dao: cultivators(s, n) }; s.flags[`asked:${n.id}`] = true; say(s, `${n.name} finds you at dusk and does not talk about the weather. "I have been thinking," ${n.name} says, "that I would like to grow old near you. Or not grow old. Whichever you do."`, 'warm', 'marriage'); },
  choices: s => [
    { id: 'yes', style: 'mercy', text: 'Say yes', run: s => goto(s, 'b.wed', s.scene.data) },
    { id: 'no', style: 'withdraw', text: 'Say no, as gently as you can', run: s => { const n = who(s); remember(s, n, 'said no to me', -10, 5); say(s, `${n.name} nods. "I thought you might," ${n.name} says. "I wanted to have asked."`); back(s); } },
  ],
});
