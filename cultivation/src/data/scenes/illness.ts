// FALLING ILL (update 026). People close to you do not die out of nowhere: they fall ill first (engine/time.ts),
// for months. Most tell you. Some do not want to, and you only see it if you visit and look (people.ts).
// You can sit with them, send for a doctor, treat them, give them a pill or an old root, or risk your qi.
// Old age cannot be treated. It can only be sat with.
import { defineScene, goto, check, coins, remember, npcDies, stat, living, ENDS, QI_ILLS } from '../../engine/core';
import { say, type GameState, type Npc } from '../../engine/state';
import { pass, closeTo } from '../../engine/time';
import { layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { knowsTerm } from '../../engine/knowledge';
import { rankOf } from '../careers';
import { after, HUB } from './flow';
import { REGION } from './people';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const back = (s: GameState) => after(s, poolOf(s), 0);
const who = (s: GameState) => s.npcs[s.scene.data!.id];
const cultivating = (s: GameState) => layerOf(s) >= 1 || inFoundation(s) || inCore(s);
/** What you can see, before anyone says anything. */
export const signOf = (n: Npc) => {
  const c = n.ailing?.cause || '';
  return /end of their years/i.test(c) ? `${n.name}'s hair has gone white in a season. ${n.name} sits facing the wall more than not, and speaks of a last seclusion.`
    : /heart demon/i.test(c) ? `${n.name} answers people who are not there, and goes quiet when you look.`
    : /grey/i.test(c) ? `There is a grey sheen on ${n.name}'s skin, and ${n.name} flinches at the sky.`
    : /curse/i.test(c) ? `${n.name}'s shadow is a little late following ${n.name}, and the dogs will not go near.`
    : /corpse poison/i.test(c) ? `${n.name}'s nails have gone black, and there is a smell of cold earth that does not wash off.`
    : /deviation/i.test(c) ? `${n.name}'s eyes are bloodshot at the corners, and the air near ${n.name} is too hot, then too cold.`
    : /grey in the qi/i.test(c) ? `There is a grey sheen on ${n.name}'s skin, and ${n.name} flinches at the sky.`
    : /never closed/i.test(c) ? `${n.name} keeps a hand pressed to an old scar, and it is bleeding again under the robe.`
    : /breakthrough/i.test(c) ? `${n.name} moves carefully, like someone carrying a full bowl inside, and coughs blood into a cloth.`
    : /fever/i.test(c) ? `${n.name} is flushed, and too warm to the touch, and pretends not to be.`
    : /cough/i.test(c) ? `${n.name} coughs into a sleeve, and folds the sleeve over before you can see it.`
    : /fall/i.test(c) ? `${n.name} walks with a stick that was not there before, and does not mention it.`
    : /water/i.test(c) ? `${n.name} is thin and grey, and leaves most of the rice.`
    : /wound/i.test(c) ? `${n.name} keeps one arm close, and smells faintly of something sweet and wrong.`
    : `${n.name} is slower than before, and sleeps in the afternoons, and has started saying things twice.`;
};
const sickHere = (s: GameState) => living(s, n => !!n.ailing && !n.ailing.hidden && !n.ailing.told && n.place === s.location && closeTo(s, n))[0];
const sickFar = (s: GameState) => living(s, n => !!n.ailing && !n.ailing.hidden && !n.ailing.told && n.place !== s.location && (n.family || n.role === 'spouse' || ((n as any).bonds || []).length > 0))[0];
/** Called from flow.after: someone close is ill, here, or word comes from far away. */
export function illnessCheck(s: GameState, p: number): boolean {
  if (s.combat) return false;
  const here = sickHere(s); if (here) { here.ailing!.told = true; goto(s, 'ail.see', { id: here.id }); return true; }
  const far = sickFar(s); if (far && p > 0) { far.ailing!.told = true; goto(s, 'ail.word', { id: far.id }); return true; }
  return false;
}

defineScene({
  id: 'ail.see',
  enter: s => { const n = who(s); say(s, ENDS.test(n.ailing?.cause || '') ? `${signOf(n)} The old women look at ${n.name}, and then at you, and do not say anything. They do not need to.` : `${signOf(n)} "${n.ailing?.cause}," ${n.name} says at last, when you ask. "It will pass." It may not.`, 'narr', 'sickbed'); },
  choices: s => {
    const n = who(s), old = ENDS.test(n.ailing?.cause || ''), qiIll = QI_ILLS.includes(n.ailing?.cause || '');
    return [
      { id: 'sit', style: 'mercy', text: `Stay with ${n.name} for a while`, hint: old ? 'There is no medicine for this. There is company.' : 'Company does more than people think.', run: s => {
        pass(s, 1); if (s.dead) return; const n = who(s); if (!n.alive) { back(s); return; }
        if (n.ailing && !old) n.ailing.treated = (n.ailing.treated || 0) + 0.5;
        remember(s, n, 'stayed with me when I was ill', 10, 5);
        say(s, old ? `You stay. You talk about the old days, and some of the new ones. ${n.name} falls asleep in the middle of a sentence, holding your sleeve.` : `You stay, and fetch water, and say stupid things until ${n.name} laughs and coughs at the same time.`, 'warm'); back(s);
      } },
      { id: 'doctor', style: 'bargain', text: 'Send for a doctor (40 copper)', show: () => !old && !qiIll, req: s => s.char.coins < 40 ? 'Requires: 40 copper' : null, run: s => { coins(s, -40); const n = who(s); if (n.ailing) n.ailing.treated = (n.ailing.treated || 0) + 1; say(s, 'The doctor comes, frowns, leaves bitter packets and a bill. It is something.'); back(s); } },
      { id: 'treat', style: 'plain', text: 'Treat them yourself', show: () => !old && !qiIll && rankOf(s, 'physician') >= 1, run: s => { const n = who(s); if (n.ailing) n.ailing.treated = (n.ailing.treated || 0) + 1.5; pass(s, 1); if (s.dead) return; say(s, 'You know this. You have seen it go both ways. You do everything right, and wait.'); back(s); } },
      { id: 'pill', style: 'special', text: 'Give them a pill from your bag', show: () => !old && ((s.char.pills.purge || 0) > 0 || (s.char.pills.vein || 0) > 0), run: s => {
        const n = who(s), k = (s.char.pills.purge || 0) > 0 ? 'purge' : 'vein'; s.char.pills[k] -= 1;
        if (n.ailing) n.ailing.treated = (n.ailing.treated || 0) + 1.5; say(s, `A pill meant for someone who breathes the cold, in a body that does not. ${n.name} sweats for two days, and then sleeps for three.`); back(s);
      } },
      { id: 'herb', style: 'special', text: 'Brew them your oldest root', show: () => !old && s.char.herbs.some(h => h.years >= 50), run: s => {
        const i = s.char.herbs.findIndex(h => h.years >= 50); const h = s.char.herbs.splice(i, 1)[0]; const n = who(s); if (n.ailing) n.ailing.treated = (n.ailing.treated || 0) + 1.5;
        say(s, `Your ${h.name} goes into the pot. ${n.name} drinks it without knowing what it is worth, which is how it should be.`, 'warm'); back(s);
      } },
      { id: 'qi', style: 'force', text: s => `Push ${knowsTerm(s, 'qi') ? 'qi' : 'the cold inside you'} into them`, show: () => cultivating(s), hint: 'A mortal body is a paper lantern. You are a fire.', run: s => {
        const n = who(s);
        if (check(s, stat(s, 'comprehension') + (inCore(s) ? 40 : inFoundation(s) ? 20 : layerOf(s) * 2), old ? 95 : 60)) { delete n.ailing; remember(s, n, 'you saved me', 20, 5); say(s, old ? `For a moment the years go out of ${n.name}'s face. Only a few of them. Enough for a season more, perhaps a year.` : 'It goes in like warm water. By morning the illness is gone, the way a fever leaves a child: all at once, and rude about it.', 'warm'); if (old) { n.lifespan += 2; } }
        else { npcDies(s, n, 'Died when someone tried to save them with qi'); say(s, 'It is too much. You feel it go wrong the moment it goes in.', 'death'); }
        back(s);
      } },
      { id: 'go', style: 'withdraw', text: 'Say you will come back, and go', run: s => { const n = who(s); remember(s, n, 'left when I was ill', -5, 4); say(s, `${n.name} nods. "Go," ${n.name} says. "I'm fine."`); back(s); } },
    ];
  },
});
defineScene({
  id: 'ail.word',
  enter: s => { const n = who(s); say(s, `Word reaches you from ${n.place === 'village' ? 'home' : 'far away'}: ${n.name} is ill. ${ENDS.test(n.ailing?.cause || '') ? 'Very old, the message says, and getting no younger.' : `${n.ailing?.cause}. It has been a month already.`}`, 'narr'); },
  choices: s => {
    // not into a sect you do not belong to (its gate is closed to you; you would end up in its halls as if you were a disciple)
    const n = who(s), canGo = !s.sect && REGION[n.place] === REGION[s.location] && !(HUB[n.place] || '').startsWith('sect.');
    return [
      { id: 'go', style: 'mercy', text: `Go to ${n.name}`, show: () => canGo, run: s => { const n = who(s); pass(s, 1); if (s.dead) return; s.location = n.place; if (!n.alive) { say(s, `You are too late. ${n.name} was buried two days ago.`, 'death'); back(s); return; } goto(s, 'ail.see', { id: n.id }); } },
      { id: 'money', style: 'bargain', text: 'Send money for a doctor (30 copper)', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null, run: s => { coins(s, -30); const n = who(s); if (n.ailing) n.ailing.treated = (n.ailing.treated || 0) + 1; remember(s, n, 'sent money when I was ill', 4); say(s, 'You send it with a carter you half trust. Whether it arrives is the carter\'s business.'); back(s); } },
      { id: 'cannot', style: 'withdraw', text: 'You cannot go. Not now.', run: s => { const n = who(s); remember(s, n, 'did not come when I was ill', -8, 4); say(s, 'You go on with what you were doing. It is harder to do than it was yesterday.'); back(s); } },
    ];
  },
});
