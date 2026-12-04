// What comes after a death. You find out when you are next where they lived: a grave, what they left you,
// and (for people who held a post) whoever holds it now. The world does not stop to tell you sooner.
import { defineScene, bump, remember, meet, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, type GameState, type Npc } from '../../engine/state';
import { pass } from '../../engine/time';
import { home } from './flow';

/** Is a place "here" for the character? (The village and the county lanes count as home for each other.) */
export const placeHere = (s: GameState, place: string) => place === s.location || (['village', 'county'].includes(place) && ['village', 'county'].includes(s.location));
/** A post that changed hands where you are now, that you have not heard about. */
export const pendingPost = (s: GameState) => (s.flags.news || []).find((x: any) => placeHere(s, x.place));
/** Someone you knew who died here while you were not looking. */
export const pendingDeath = (s: GameState): Npc | undefined =>
  Object.values(s.npcs).find(n => !n.alive && n.met && !n.heard && !n.family && placeHere(s, n.place));

const pron = (n: Npc) => (n.sex === 'female' ? ['she', 'her'] : ['he', 'his']);
/** What someone who liked you leaves behind (only if they did). */
const LEGACY: Record<string, { item: string; line: string; give: (s: GameState) => void }> = {
  boxer: { item: 'Iron Arm Gao\'s scarred leather bracers', line: 'He left you his bracers. Somebody wrote your name on the bundle, badly.', give: s => { s.char.martial = Math.min(100, s.char.martial + 4); } },
  teacher: { item: 'Teacher Cen\'s annotated classics', line: 'He left you his books, the margins full of drunken notes about the stars.', give: s => { s.char.learning = Math.min(100, s.char.learning + 5); bump(s, 'comprehension', 1); } },
  lu: { item: 'Lu Heng\'s notes on the wall', line: 'He left you a bundle of notes: twenty years of failing at the same wall, written down so you would not have to.', give: s => { s.flags.luNotes = true; } },
  kong: { item: 'Brother Kong\'s broom', line: 'He left you his broom. Nobody knows why. You think you do.', give: s => bump(s, 'daoHeart', 3) },
  linque: { item: 'Lin Que\'s plain cup', line: 'He left you his cup, and a note: "Thumb over the rim. Always."', give: s => { s.flags.poisonResist = (s.flags.poisonResist || 0) + 2; } },
  flea: { item: 'Little Flea\'s knife', line: 'Her crew gives you her knife. "She said you\'d know why," one of them says. You do.', give: s => { s.char.martial = Math.min(100, s.char.martial + 2); } },
};

defineScene({
  id: 'news.death',
  enter: s => {
    const n = pendingDeath(s)!; n.heard = true; s.scene.data = { id: n.id };
    const years = Math.max(0, Math.floor((s.t - (n.deathT || s.t)) / 12));
    say(s, `${n.name} is dead. ${n.deathCause || 'Nobody can tell you how'}.${years >= 1 ? ` It was ${years === 1 ? 'a year' : `${years} years`} ago. Nobody thought to tell you.` : ' It was not long ago.'}`, 'death');
  },
  choices: s => {
    const n = s.npcs[s.scene.data?.id];
    const out: ChoiceDef[] = [
      { id: 'grave', style: 'mercy', text: n ? `Find ${pron(n)[1]} grave` : 'Find the grave', run: s => {
        const n = s.npcs[s.scene.data?.id];
        say(s, 'A mound, a board with a name on it, already weathered. Someone has left a bowl of rice there. It is not you.', 'warm');
        bump(s, 'daoHeart', 1);
        const legacy = n && n.opinion >= 30 ? LEGACY[n.id.split('~')[0]] : undefined;
        if (legacy && !s.char.items.includes(legacy.item)) { say(s, legacy.line, 'warm'); s.char.items.push(legacy.item); legacy.give(s); chronicle(s, `Was left ${legacy.item}.`); }
        pass(s, 1); if (s.dead) return; home(s);
      } },
      { id: 'incense', style: 'mercy', text: 'Burn incense for them (2 copper)', show: s => s.char.coins >= 2, run: s => { coins(s, -2); say(s, 'The smoke goes straight up. There is no wind at all.'); bump(s, 'daoHeart', 1); home(s); } },
      { id: 'on', style: 'withdraw', text: 'Go on with your day', run: s => { say(s, 'People die. You go on with your day. It is what everyone does.'); home(s); } },
    ];
    return out;
  },
});

defineScene({
  id: 'news.post',
  enter: s => {
    const x = pendingPost(s)!; s.flags.news = (s.flags.news || []).filter((y: any) => y !== x);
    const dead = s.npcs[x.dead], heir = s.npcs[x.post];
    if (dead) dead.heard = true;
    s.scene.data = { post: x.post };
    say(s, `${dead?.name || 'The one who was here before'} is dead. ${dead?.deathCause || ''}.`, 'death');
    say(s, `${heir.name} holds the post now. ${x.note}`);
    meet(heir);
  },
  choices: () => [
    { id: 'bow', style: 'withdraw', text: 'Bow to the new one', run: s => { const h = s.npcs[s.scene.data?.post]; if (h) remember(s, h, 'bowed to me on my first day', 3); say(s, 'You bow. They look at you the way the last one did, at first. You will have to begin again with them.'); home(s); } },
    { id: 'ask', style: 'observe', text: 'Ask how it happened', run: s => { say(s, 'Nobody tells you much. "Time," someone says. That is the whole answer, and it is true.'); home(s); } },
  ],
});
