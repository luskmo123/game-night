// PEOPLE COME TO YOU (update 029). The people you know live their own lives (engine/npclife.ts); now and then
// those lives arrive at your door. A friend who was robbed. Two people you know who have fallen out, each
// wanting you on their side. A wedding. A child to be named. Mortals who fear you, bringing what they cannot
// spare. Someone who resents you, talking. Each visit grows out of what is actually happening to that person.
import { defineScene, goto, check, coins, remember, stat, living } from '../../engine/core';
import { say, chronicle, type GameState, type Npc } from '../../engine/state';
import { pass } from '../../engine/time';
import { chance, randInt, pick } from '../../engine/rng';
import { regardOf, fearOf, playerLevel, seenLevel, standing } from '../../engine/standing';
import { knowsTerm } from '../../engine/knowledge';
import { after } from './flow';
import { couldKnow, howTheyKnow } from '../../engine/npclife';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const back = (s: GameState) => after(s, poolOf(s), 0);
const who = (s: GameState) => s.npcs[s.scene.data!.id];
const other = (s: GameState) => s.npcs[s.scene.data!.id2];
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');
const him = (n: Npc) => (n.sex === 'female' ? 'her' : 'him');
const life = (n: Npc) => ((n as any).life || []) as { t: number; text: string }[];
const rel = (n: Npc) => ((n as any).rel || {}) as Record<string, number>;
const ageOf = (s: GameState, n: Npc) => (s.t - n.bornT) / 12;
const here = (s: GameState) => living(s, n => n.met && n.place === s.location && !n.ailing && ageOf(s, n) >= 15);
const recent = (s: GameState, n: Npc, re: RegExp, months: number) => life(n).filter(e => re.test(e.text) && s.t - e.t <= months && e.t > ((n as any).knockT ?? -1)).pop();
const stranger = (s: GameState) => (knowsTerm(s, 'cultivator') ? 'a cultivator' : 'what you are now');

const BAD = /robbed|flooded|cheated|lost (his|her) place/;
/** Whose life comes to your door, if anyone's. Highest need first. */
function caller(s: GameState): { scene: string; id: string; id2?: string } | null {
  const ppl = here(s);
  for (const n of ppl) if (regardOf(s, n) >= 15 && recent(s, n, BAD, 24)) return { scene: 'kn.trouble', id: n.id };
  for (const n of ppl) for (const [oid, v] of Object.entries(rel(n))) {
    const o = s.npcs[oid];
    // only people who could know each other, and only if you know both well enough that your word would matter to both (update 049)
    if (v < 0 && o?.alive && o.met && o.place === s.location && s.flags[`feud:${[n.id, oid].sort().join(':')}`] === undefined && regardOf(s, n) >= 10 && regardOf(s, o) >= 5 && couldKnow(s, n, o)) return { scene: 'kn.feud', id: n.id, id2: oid };
  }
  for (const n of ppl) if (regardOf(s, n) >= 50 && recent(s, n, /^had a (son|daughter)/, 12)) return { scene: 'kn.child', id: n.id };
  for (const n of ppl) if (regardOf(s, n) >= 10 && recent(s, n, /^married /, 12)) return { scene: 'kn.wedding', id: n.id };
  for (const n of ppl) if (seenLevel(s, n) > 0 && (n.layer || 0) === 0 && !n.family && fearOf(s, n) >= 30 && regardOf(s, n) < 30 && s.t - (s.flags.tributeT ?? -99) >= 36) return { scene: 'kn.tribute', id: n.id };
  for (const n of ppl) if (regardOf(s, n) <= -15 && ['proud', 'bitter', 'cruel', 'sharp'].includes(n.trait) && s.t - ((n as any).talkT ?? -99) >= 24) return { scene: 'kn.talk', id: n.id };
  return null;
}
/** After time passes: maybe someone comes. At most once every six months. */
export function knockCheck(s: GameState, p: number): boolean {
  if (s.combat || p <= 0 || s.t - (s.flags.knockT ?? -99) < 6) return false;
  const c = caller(s); if (!c || !chance(s, 0.6)) return false;
  s.flags.knockT = s.t; (s.npcs[c.id] as any).knockT = s.t;
  if (c.id2) s.flags[`feud:${[c.id, c.id2].sort().join(':')}`] = 0;   // asked once; your answer replaces this
  goto(s, c.scene, { id: c.id, id2: c.id2 }); return true;
}

// ---------- a friend in trouble ----------
defineScene({
  id: 'kn.trouble',
  enter: s => {
    const n = who(s), e = life(n).filter(x => BAD.test(x.text)).pop()!;
    s.scene.data!.what = /robbed/.test(e.text) ? 'robbed' : /flooded/.test(e.text) ? 'flood' : /cheated/.test(e.text) ? 'cheated' : 'place';
    const w = s.scene.data!.what;
    say(s, w === 'robbed' ? `${n.name} comes to you with a bruise going yellow along ${his(n)} jaw. "Three of them, on the road," ${n.name} says. "I know where they drink. I am not asking you to do anything. I am only telling you where they drink."`
      : w === 'flood' ? `${n.name} comes to you with mud still in the seams of ${his(n)} sleeves. The river took the house, the seed and the ox. "I need to borrow," ${n.name} says, and cannot look at you while saying it.`
      : w === 'cheated' ? `${n.name} comes to you with a ledger. ${n.name}'s partner emptied the strongbox and moved to the next county with a new name. "He still owes me," ${n.name} says. "Everyone knows he owes me. Nobody will go."`
      : `${n.name} comes to you with everything ${n.name} owns tied in one cloth. "They let me go," ${n.name} says. "Twenty years, and they let me go. I need work. Any work."`);
  },
  choices: s => {
    const w = s.scene.data!.what, cult = playerLevel(s) > 0;
    return [
      { id: 'money', style: 'mercy', text: 'Give money (30 copper)', req: s => (s.char.coins < 30 ? 'Not enough' : null), run: s => {
        const n = who(s); coins(s, -30); remember(s, n, 'helped me when I had nothing', 12, 5);
        say(s, `${n.name} takes it with both hands. Neither of you says anything about paying it back. ${n.name} will remember it longer than you will.`, 'warm'); back(s);
      } },
      { id: 'go', style: 'ruthless', text: w === 'robbed' ? 'Go to where they drink' : w === 'cheated' ? 'Go to the next county and collect' : 'Go and speak for them', show: () => w !== 'flood', hint: cult ? 'They are mortals.' : 'There may be more of them than you.', run: s => {
        const n = who(s); pass(s, 0); if (s.dead) return;
        const power = playerLevel(s) * 12 + s.char.martial + (w === 'place' ? stat(s, 'luck') : 0);
        if (check(s, power, w === 'place' ? 60 : 55)) {
          const got = w === 'place' ? 0 : randInt(s, 15, 45); if (got) coins(s, Math.floor(got / 3));
          remember(s, n, w === 'place' ? 'spoke for me, and got me my place back' : 'got back what was taken from me', 16, 6);
          if (w !== 'place') n.fear = (n.fear || 0) + (cult ? 6 : 0);
          say(s, w === 'robbed' ? `There are three of them. Afterwards there are three of them on the floor. You bring ${n.name} back the purse and a little more, for the jaw.${cult ? ` ${n.name} looks at your hands, and at you, and says thank you a little too carefully.` : ''}`
            : w === 'cheated' ? `The new name does not survive the conversation. Neither does most of the money he took, but some of it does. ${n.name} counts it at the table, twice.`
            : `You talk to the man who let ${n.name} go until he finds that he made a mistake. ${n.name} is back at work the next morning.`, 'warm');
        } else {
          s.char.health = Math.max(1, s.char.health - randInt(s, 6, 18)); s.char.injuredMonths = Math.max(s.char.injuredMonths, 1);
          remember(s, n, 'tried, for me', 6, 3);
          say(s, w === 'robbed' ? 'There are five of them, not three. You come home in the dark with the taste of blood in your mouth and nothing in your hands. The next day, quietly, the whole street knows you tried.' : 'It goes badly. Doors close. A man you do not know threatens you in a voice that suggests he has done it before. You come back with nothing but the trying.');
        }
        back(s);
      } },
      { id: 'work', style: 'mercy', text: 'Ask around for work for them', show: () => w === 'place' || w === 'flood', run: s => {
        const n = who(s); pass(s, 0);
        if (check(s, s.char.learning + stat(s, 'luck'), 70)) { remember(s, n, 'found me work', 10, 4); say(s, `It takes a week of asking. A dyer needs a back. ${n.name} starts on the first of the month.`, 'warm'); }
        else { remember(s, n, 'tried to find me work', 3); say(s, 'Nobody is hiring. Nobody is ever hiring when it matters.'); }
        back(s);
      } },
      { id: 'no', style: 'ruthless', text: 'Tell them you cannot help', run: s => {
        const n = who(s); remember(s, n, 'turned me away', -8, 3);
        say(s, fearOf(s, n) >= 30 ? `${n.name} apologises for asking. Apologises again. Backs out of the door still apologising.` : `"No," ${n.name} says. "Of course." ${n.name} does not come to you again for anything.`); back(s);
      } },
    ];
  },
});

// ---------- two people you know have fallen out ----------
defineScene({
  id: 'kn.feud',
  enter: s => { const a = who(s), b = other(s), why = ((a as any).why || {})[b.id] as string | undefined;
    say(s, `${a.name} catches you in the street. It is about ${b.name}${why ? ` and ${why}` : ''}: it has been about ${b.name} for a year now. ${howTheyKnow(a, b) && howTheyKnow(a, b) !== 'as family' ? `They know each other ${howTheyKnow(a, b)}. ` : ''}${why ? `${a.name} tells you all of it, the way people tell a thing they have told themselves a hundred times. ` : ''}"You know ${him(b)}," ${a.name} says. "You know me. Tell me who is in the right." Behind a shutter across the way, someone is listening very carefully. It is probably ${b.name}.`); },
  choices: s => {
    const a = who(s), b = other(s), key = `feud:${[a.id, b.id].sort().join(':')}`;
    const settle = (s: GameState, v: number) => { s.flags[key] = v; rel(a)[b.id] = rel(b)[a.id] = v; };
    return [
      { id: 'a', style: 'plain', text: `Side with ${a.name}`, run: s => { remember(s, a, 'took my side', 10, 4); remember(s, b, `sided with ${a.name} against me`, -12, 4); settle(s, -2);
        say(s, `You say it in the street, where it counts. ${a.name} walks home taller. ${b.name}'s shutter closes, and does not open when you pass, for a long time.`); back(s); } },
      { id: 'b', style: 'plain', text: `Side with ${b.name}`, run: s => { remember(s, b, 'took my side', 10, 4); remember(s, a, `sided with ${b.name} against me`, -12, 4); settle(s, -2);
        say(s, `"${b.name} is right," you say. ${a.name} stares at you as if you had struck ${him(a)}. Then ${a.name} goes, and you have made a choice, and it will stay made.`); back(s); } },
      { id: 'peace', style: 'mercy', text: 'Sit them both down at one table', hint: 'If it works, both are grateful. If it fails, both blame you.', run: s => {
        pass(s, 0);
        if (check(s, stat(s, 'daoHeart') / 2 + s.char.learning / 2 + (regardOf(s, a) + regardOf(s, b)) / 4, 55)) {
          settle(s, 1); remember(s, a, `made peace between me and ${b.name}`, 8, 4); remember(s, b, `made peace between me and ${a.name}`, 8, 4); chronicle(s, `Made peace between ${a.name} and ${b.name}.`);
          say(s, `It takes three pots of tea and one long silence. Then ${a.name} laughs at something ${b.name} says, and seems surprised to have done it. They leave together.`, 'warm');
        } else { settle(s, -2); remember(s, a, 'wasted my evening', -4); remember(s, b, 'wasted my evening', -4); say(s, 'Old words get said again, and new ones. Somebody knocks over the tea. They leave by different doors, and both of them are a little angrier at you than at each other.'); }
        back(s);
      } },
      { id: 'out', style: 'withdraw', text: 'Stay out of it', run: s => { remember(s, a, 'would not stand with me', -3); s.flags[key] = -1;
        say(s, `"It is between the two of you," you say. ${a.name} hears what it means: not for you. Behind the shutter, ${b.name} hears the same.`); back(s); } },
    ];
  },
});

// ---------- a wedding ----------
defineScene({
  id: 'kn.wedding',
  enter: s => { const n = who(s), p = (n as any).partner || 'someone from the next street';
    say(s, `${n.name} is marrying ${p}. A boy brings the invitation, red paper, the characters a little crooked. "${n.name} says you have to come," the boy says. "Those are the words. Have to."`); },
  choices: () => [
    { id: 'gift', style: 'mercy', text: 'Go, with a gift (15 copper)', req: s => (s.char.coins < 15 ? 'Not enough' : null), run: s => { const n = who(s); coins(s, -15); pass(s, 0);
      remember(s, n, 'came to my wedding, with a gift', 9, 4);
      say(s, `${n.name} sees you come in and stops in the middle of bowing to an uncle. The rice wine is cheap and there is too much of it. Someone sings badly and everyone joins in.${standing(s, n).factors.some(f => f.id === 'looks' && f.v > 0) ? ' More than one person asks who you are.' : ''}`, 'warm'); back(s); } },
    { id: 'go', style: 'plain', text: 'Go, with empty hands', run: s => { const n = who(s); pass(s, 0); remember(s, n, 'came to my wedding', 4, 2);
      say(s, `You eat, you drink, you bow to the right people. ${n.name} squeezes your arm on the way past and does not notice your hands are empty. ${n.name}'s mother does.`); back(s); } },
    { id: 'no', style: 'withdraw', text: 'Do not go', run: s => { const n = who(s); remember(s, n, 'did not come to my wedding', -5, 3);
      say(s, `You hear the drums from three streets away, and then the singing, and then, late, the quiet.`); back(s); } },
  ],
});

// ---------- a child, and a name ----------
defineScene({
  id: 'kn.child',
  enter: s => { const n = who(s), e = recent(s, n, /^had a (son|daughter)/, 99) || life(n).filter(x => /^had a/.test(x.text)).pop()!; s.scene.data!.kid = /son/.test(e.text) ? 'son' : 'daughter';
    say(s, `${n.name} puts a ${s.scene.data!.kid} in your arms before you can say anything. The child is red, furious and very small. "Give ${s.scene.data!.kid === 'son' ? 'him' : 'her'} a name," ${n.name} says. "I want it to come from you."`, 'warm'); },
  choices: s => {
    const kid = s.scene.data!.kid as string;
    const nameIt = (s: GameState, what: string) => { const n = who(s); (n as any).childNamed = what; remember(s, n, 'named my child', 10, 6); chronicle(s, `Named ${n.name}'s ${kid}: ${what}.`);
      say(s, `"${what}," you say. ${n.name} says it back, slowly, trying it. The child does not care, and goes to sleep.`, 'warm'); back(s); };
    return [
      { id: 'own', style: 'mercy', text: `Give the ${kid} your own name`, run: s => nameIt(s, s.char.name.split(' ').pop()!) },
      { id: 'hope', style: 'mercy', text: 'A name that means a long life', run: s => nameIt(s, pick(s, ['Changshou', 'Yongnian', 'Shoukang'])) },
      { id: 'plain', style: 'plain', text: 'Something plain, so heaven does not notice', hint: 'Old people say heaven takes children with beautiful names.', run: s => nameIt(s, pick(s, ['Shitou', 'Gouzi', 'Ercao'])) },
      { id: 'no', style: 'withdraw', text: 'Hand the child back. It is not your place', run: s => { const n = who(s); remember(s, n, 'would not name my child', -3);
        say(s, `${n.name} takes the child back and smiles, and the smile stays where it is for a moment after the rest of the face has stopped.`); back(s); } },
    ];
  },
});

// ---------- mortals who fear you ----------
defineScene({
  id: 'kn.tribute',
  enter: s => { const n = who(s); s.flags.tributeT = s.t;
    say(s, `${n.name} comes with two neighbours behind, carrying a basket: eggs, a cured leg of pork, a string of copper that someone has counted many times. They put it down in front of you and step back. "For your protection," ${n.name} says, to the floor. They have heard you are ${stranger(s)}, and that is what people like you are given.`); },
  choices: () => [
    { id: 'take', style: 'ruthless', text: 'Take it', hint: 'It is what is done.', run: s => { const n = who(s); coins(s, 25); s.char.karma += 0.5;
      remember(s, n, 'took our tribute', -2, 3); n.fear = (n.fear || 0) + 5;
      say(s, 'They bow and go. Next year there will be another basket. They will go a little hungrier to fill it.'); back(s); } },
    { id: 'refuse', style: 'mercy', text: 'Send it back, all of it', run: s => { const n = who(s); remember(s, n, 'would not take from us', 12, 5); n.fear = Math.max(0, (n.fear || 0) - 10);
      say(s, `${n.name} does not understand at first. Then ${n.name} does, and something in ${his(n)} shoulders lets go. They carry the basket home between them as if it were lighter than before.`, 'warm'); back(s); } },
    { id: 'eggs', style: 'plain', text: 'Take the eggs, send back the copper', run: s => { const n = who(s); remember(s, n, 'took only the eggs', 5, 3);
      say(s, 'You keep the eggs. They take back the copper, and argue all the way home about what it means.'); back(s); } },
  ],
});

// ---------- someone who resents you, talking ----------
defineScene({
  id: 'kn.talk',
  enter: s => { const n = who(s); (n as any).talkT = s.t;
    const others = here(s).filter(o => o !== n && !o.family).slice(0, 4); s.scene.data!.heard = others.map(o => o.id);
    for (const o of others) o.opinion = Math.max(-100, o.opinion - 3);   // what is said about you sticks a little, wherever it lands
    say(s, `You find out from the way people stop talking when you come in. ${n.name} has been saying things about you: where your money came from, what you did to get it, what you will do next. None of it is quite a lie.`); },
  choices: s => [
    { id: 'face', style: 'ruthless', text: `Go and see ${who(s).name} about it`, run: s => { const n = who(s);
      if (fearOf(s, n) >= 20 || playerLevel(s) > (n.layer || 0) + 2) { n.fear = (n.fear || 0) + 12; remember(s, n, 'came to my door about what I said', -6, 4); say(s, `${n.name} goes white when you are at the door. The talk stops. ${n.name} has not forgiven you, and now also fears you, which is worse in the long run and better for now.`); }
      else { remember(s, n, 'came to threaten me, and could not', -8, 4); say(s, `${n.name} laughs at you on the doorstep, loud enough to carry. By evening that is the story too.`); }
      back(s); } },
    { id: 'gift', style: 'mercy', text: 'Send a gift and an apology for whatever it was (20 copper)', req: s => (s.char.coins < 20 ? 'Not enough' : null), run: s => { const n = who(s); coins(s, -20);
      if (check(s, stat(s, 'daoHeart') + 20, 60)) { remember(s, n, 'swallowed pride and sent a gift', 18, 4); say(s, `The gift comes back the first time. You send it again. The second time it stays, and the talk dries up.`); }
      else { remember(s, n, 'tried to buy my silence', -4); say(s, `${n.name} keeps the gift and the talk both.`); }
      back(s); } },
    { id: 'ignore', style: 'withdraw', text: 'Let them talk', run: s => { say(s, 'Talk is wind. Some of it settles, and stays settled, on people you will need later.'); back(s); } },
  ],
});
