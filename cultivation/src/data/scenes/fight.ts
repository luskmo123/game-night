// The fight screen: one scene, its choices built from the fight in progress (engine/combat.ts).
import { defineScene } from '../../engine/core';
import { knowsTerm } from '../../engine/knowledge';
import { layerOf } from '../../engine/cultivation';
import { FOES, nextMove, believedAnswer, step, strike, guard, trick, flee, talk, burn, burnBlood, mercy, soulStrike, art, useTalisman, detonate, callLaw, gateStrike } from '../../engine/combat';
import { canBurnBlood, canGateStrike } from '../../engine/body';
import { LAWS } from '../secrets';
import { GEAR } from '../gear';
import { TALISMANS } from '../talismans';
import { ARTS } from '../arts';
import { rankName, SCHOOL_NAMES, schoolFit } from '../grades';
import { artPower } from '../../engine/combat';
/** The strongest strike art you know, for you (grade, quality, rank all counted). */
const bestStrikeId = (s: GameState) => s.char.arts.filter(id => ARTS[id]?.kind === 'strike').sort((a, b) => artPower(s, b) - artPower(s, a))[0];
const bestStrike = (s: GameState) => { const a = ARTS[bestStrikeId(s)]; return a ? `${a.name} (${SCHOOL_NAMES[a.school || 'fist']} · ${rankName('art', a.rank ?? 1)})` : 'the art you mastered'; };
import type { GameState } from '../../engine/state';

const foe = (s: GameState) => FOES[s.combat!.foe];
const cold = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold');

defineScene({
  id: 'fight',
  choices: s => {
    if (!s.combat) return [{ id: 'on', text: 'Go on', run: () => {} }];
    const f = foe(s), c = s.combat;
    // a great foe's tell is on the table (update 065): mark the answer you believe in (it may be a wrong memory)
    const nm = nextMove(s), b = nm ? believedAnswer(s, c.foe, nm) : null;
    const mark = (a: 'strike' | 'guard' | 'step', plain?: string) => b?.answer === a ? (b.sure ? 'You have seen this before. This is the answer.' : 'Something in you says: this.') : plain;
    return [
      { id: 'strike', style: 'force', text: s => art(s, 'strike') ? `Strike with ${bestStrike(s)}` : layerOf(s) ? `Strike with ${cold(s)} behind the blow` : 'Hit it with whatever you have', hint: mark('strike'), run: s => strike(s) },
      ...s.char.arts.filter(id => ARTS[id]?.kind === 'strike' && id !== bestStrikeId(s)).map(id => ({ id: `art-${id}`, style: 'force' as const, text: `Strike with ${ARTS[id].name} (${SCHOOL_NAMES[ARTS[id].school || 'fist']} · ${rankName('art', ARTS[id].rank ?? 1)})`, hint: `${ARTS[id].desc}${schoolFit(ARTS[id].school, GEAR[s.char.gear?.weapon || '']?.wtype) < 1 ? ` Without a ${ARTS[id].school} in your hand it is a shadow of itself.` : ''}`, run: (s: GameState) => strike(s, id) })),
      { id: 'soul', style: 'special', text: 'Ring your spirit into its head', show: s => art(s, 'sense') > 0 && !c.data?.soul, hint: 'Once. It does not care how strong the body is.', run: soulStrike },
      ...(s.char.secrets || []).filter(id => LAWS[id] && !(c.data?.laws || []).includes(id)).map(id => ({ id: `law-${id}`, style: 'special' as const, text: knowsTerm(s, 'law of heaven') ? `Call down the law of ${LAWS[id].name}` : `Let ${LAWS[id].name.toLowerCase()} out of you`, hint: 'Once in a fight.', run: (s: GameState) => callLaw(s, id) })),
      { id: 'gatestrike', style: 'force', text: 'Strike from where you stand, through the open gates', show: s => canGateStrike(s), hint: 'It lands where a fist cannot reach.', run: gateStrike },
      { id: 'guard', style: 'observe', text: 'Keep your guard up and watch how it moves', hint: mark('guard', 'Take less. Hit harder next time.'), run: guard },
      { id: 'step', style: 'withdraw', text: 'Step aside', show: () => !!nm, hint: mark('step', 'Against a blow you can see coming.'), run: step },
      { id: 'trick', style: 'deceive', text: f.trick, show: () => !c.tricked, hint: 'Once. If it works, you get one free breath.', run: trick },
      { id: 'bribe', style: 'bargain', text: `Offer them ${f.bribe || 20} copper`, show: () => f.talk === 'bribe', run: talk },
      { id: 'plead', style: 'mercy', text: 'Kneel and put everything you carry on the ground', show: () => f.talk === 'plead', hint: 'Everything. Coins, stones, herbs, pills.', run: talk },
      { id: 'burn', style: 'special', text: s => `Stop holding ${cold(s)} back. Burn all of it at once`, show: s => layerOf(s) > 0 && !c.burning && s.char.health < s.char.maxHealth * 0.5,
        hint: 'You can feel that this would cost something that does not grow back.', run: burn },
      { id: 'burnblood', style: 'special', text: 'Let the heavy blood run as fast as it can', show: s => canBurnBlood(s) && !c.burning && s.char.health < s.char.maxHealth * 0.6,
        hint: 'Blood, not years. Still, blood.', run: burnBlood },
      ...Object.keys(TALISMANS).filter(id => TALISMANS[id].kind !== 'message' && (s.char.talismans?.[id] || 0) > 0).map(id => ({ id: `tal-${id}`, style: 'special' as const, text: `Tear the ${TALISMANS[id].name} (${s.char.talismans[id]} left)`, hint: TALISMANS[id].hint, run: (s: GameState) => useTalisman(s, id) })),
      { id: 'boomWeapon', style: 'ruthless', text: s => `Blow up ${GEAR[s.char.gear!.weapon!]?.name || 'your weapon'}`, show: s => !!s.char.gear?.weapon && !!GEAR[s.char.gear.weapon]?.needsQi && s.char.realm !== 'mortal', hint: 'One blow that does not care what realm it is. Then it is gone.', run: s => detonate(s, 'weapon') },
      { id: 'boomPet', style: 'ruthless', text: s => `Blow up ${s.char.beast?.name}`, show: s => ['corpse', 'puppet'].includes(s.char.beast?.line || ''), hint: 'It holds together because you hold it. Let go all at once.', run: s => detonate(s, 'pet') },
      { id: 'flee', style: 'withdraw', text: 'Run', hint: c.round === 1 ? 'Now, before it starts, is the best time to run.' : undefined, run: flee },
    ];
  },
});

defineScene({
  id: 'fight.mercy',
  choices: () => [
    { id: 'kill', style: 'ruthless', text: 'Finish it', hint: 'People have masters, brothers, sons.', run: s => mercy(s, 'killed') },
    { id: 'rob', style: 'bargain', text: 'Take everything they carry and leave them there', run: s => mercy(s, 'robbed') },
    { id: 'spare', style: 'mercy', text: 'Walk away', hint: 'They will remember your face.', run: s => mercy(s, 'spared') },
  ],
});
