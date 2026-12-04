// The fight screen: one scene, its choices built from the fight in progress (engine/combat.ts).
import { defineScene } from '../../engine/core';
import { knowsTerm } from '../../engine/knowledge';
import { layerOf } from '../../engine/cultivation';
import { FOES, strike, guard, trick, flee, talk, burn, mercy, soulStrike, art, useTalisman } from '../../engine/combat';
import { TALISMANS } from '../talismans';
import type { GameState } from '../../engine/state';

const foe = (s: GameState) => FOES[s.combat!.foe];
const cold = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold');

defineScene({
  id: 'fight',
  choices: s => {
    if (!s.combat) return [{ id: 'on', text: 'Go on', run: () => {} }];
    const f = foe(s), c = s.combat;
    return [
      { id: 'strike', style: 'force', text: s => art(s, 'strike') ? 'Strike with the art you mastered' : layerOf(s) ? `Strike with ${cold(s)} behind the blow` : 'Hit it with whatever you have', run: strike },
      { id: 'soul', style: 'special', text: 'Ring your spirit into its head', show: s => art(s, 'sense') > 0 && !c.data?.soul, hint: 'Once. It does not care how strong the body is.', run: soulStrike },
      { id: 'guard', style: 'observe', text: 'Keep your guard up and watch how it moves', hint: 'Take less. Hit harder next time.', run: guard },
      { id: 'trick', style: 'deceive', text: f.trick, show: () => !c.tricked, hint: 'Once. If it works, you get one free breath.', run: trick },
      { id: 'bribe', style: 'bargain', text: `Offer them ${f.bribe || 20} copper`, show: () => f.talk === 'bribe', run: talk },
      { id: 'plead', style: 'mercy', text: 'Kneel and put everything you carry on the ground', show: () => f.talk === 'plead', hint: 'Everything. Coins, stones, herbs, pills.', run: talk },
      { id: 'burn', style: 'special', text: s => `Stop holding ${cold(s)} back. Burn all of it at once`, show: s => layerOf(s) > 0 && !c.burning && s.char.health < s.char.maxHealth * 0.5,
        hint: 'You can feel that this would cost something that does not grow back.', run: burn },
      ...Object.keys(TALISMANS).filter(id => TALISMANS[id].kind !== 'message' && (s.char.talismans?.[id] || 0) > 0).map(id => ({ id: `tal-${id}`, style: 'special' as const, text: `Tear the ${TALISMANS[id].name} (${s.char.talismans[id]} left)`, hint: TALISMANS[id].hint, run: (s: GameState) => useTalisman(s, id) })),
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
