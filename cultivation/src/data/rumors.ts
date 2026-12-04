// Gossip. The world reaches a mortal only as talk: late, distorted, sometimes false (WORLD_BIBLE §12).
// Every rumour is spoken by someone (in quotes), and teaches at most one knowledge entry as a word source.
import { ageYears, type GameState } from '../engine/state';
import { pick, rand } from '../engine/rng';
import { happened } from '../engine/world';
import { knows } from '../engine/knowledge';

export interface Rumor { who: string; speaker: string; text: string; teaches?: string; when?: (s: GameState) => boolean; weight?: number }

const near = (s: GameState) => s.world.testT - s.t;
export const RUMORS: Record<'teashed' | 'riverfork', Rumor[]> = {
  teashed: [
    { who: 'Lame Bo', speaker: 'bo', text: '"An immortal drank tea right here, forty years ago. Paid with a silver leaf." He still has the leaf. He shows it to anyone.', teaches: 'world.immortals' },
    { who: 'a basket weaver', speaker: 'weaver', text: '"The immortals come down sometimes and take children. The ones they take, you never see again."', teaches: 'world.immortals_take' },
    { who: 'the old women by the well', speaker: 'well', text: '"Don\'t look up too long," they tell the children. "The sky looks back." Nobody remembers who said it first.', teaches: 'mystery.sky_saying' },
    { who: 'a tinker', speaker: 'tinker', text: '"My grandfather caught fish in this marsh as long as a man. Now look at them." He holds up his hand.' },
    { who: 'two old men', speaker: 'oldmen', text: '"An old root is worth ten young ones," one says. "Like wine." The other says it is like nothing at all.', teaches: 'item.old_herbs' },
    { who: 'a pedlar\'s boy', speaker: 'pedlarboy', text: '"My master once sold a thousand-year ginseng to a magistrate," he boasts. "It raised his mother from the dead."', teaches: 'item.thousand_ginseng' },
    { who: 'a carter', speaker: 'carter', text: '"There\'s a man in the Qingli market, Iron Arm Gao. Breaks bricks with his arm. Teaches anyone with coin."', teaches: 'people.boxer', when: s => !s.npcs.boxer || s.npcs.boxer.name === 'Iron Arm Gao' },
    { who: 'a boatman', speaker: 'boatman', text: '"Riverfork," he says, as if it tastes good. "A week down the river. Work for anyone who can carry a sack."', teaches: 'place.riverfork' },
    { who: 'Lame Bo', speaker: 'bo2', text: '"Never show your money on the road. My cousin did. They found his shoes."', teaches: 'danger.greed' },
    { who: 'a woman selling eggs', speaker: 'eggs', text: '"The immortals are coming to Qingli again," she says. "To test the children. I heard it from my sister\'s husband."', teaches: 'event.recruitment', when: s => near(s) <= 10 && near(s) >= -1, weight: 4 },
    { who: 'the headman\'s wife', speaker: 'headwife', text: '"Before the new moon," she says. "In the county square. Any child twelve to sixteen."', teaches: 'event.recruitment', when: s => near(s) <= 4 && near(s) >= -1, weight: 4 },
    { who: 'a carter', speaker: 'carter2', text: '"Eleven taken out of six hundred," he says. "Eleven. And a rich boy with a red stone."', when: s => s.world.testHeld && !s.flags.wentToTest },
    { who: 'a man back from the capital', speaker: 'capital', text: '"There\'s one at the very top, in the capital. Four hundred and eighty years old. They melt down a city\'s taxes to keep him breathing."', teaches: 'world.ancestor', when: s => ageYears(s) >= 15 },
    { who: 'a soldier on leave', speaker: 'soldier', text: '"Bells rang in the capital nine days. The old one is dead," he says. "Now watch them tear each other apart."', teaches: 'world.ancestor_dead', when: s => happened(s, 'ancestorDead'), weight: 3 },
    { who: 'a refugee', speaker: 'refugee', text: '"Sunfall," she says, and nothing else for a long time. "They came over the passes. Sunfall."', teaches: 'world.sunfall', when: s => happened(s, 'sunfall'), weight: 3 },
    { who: 'a monk passing through', speaker: 'monk', text: '"Hollow Bell is ash," the grey monk says, very calm. "The merchants did it. Merchants." He walks on before anyone can ask.', teaches: 'sect.blacksilk_devils', when: s => happened(s, 'hollowBellFell') && knows(s, 'sect.blacksilk') },
  ],
  riverfork: [
    { who: 'a caravan man with white dust in his beard', speaker: 'moling', text: '"Mo Ling," he says. "Across the Bone Wind. The porters there don\'t breathe, and the pay is good, if you don\'t mind who you work beside."', teaches: 'place.moling' },
    { who: 'a docker', speaker: 'buyers', text: '"The Furnace buyers come through every few years," he says. "One copper to touch the stone. My cousin touched it at thirty. They bought him."' },
    { who: 'an old pawnbroker\'s boy', speaker: 'pawn', text: '"We had a real immortal\'s page once," he says. "Grandfather sold it for forty copper. He still talks about it."' },
    { who: 'a boatman from upriver', speaker: 'ruinsboat', text: '"The valley in the west opened again," he says. "Every sect sent its young down. My cousin\'s boy went. Thirty years ago my cousin went."', teaches: 'place.sunken_ruins', when: s => s.t < (s.world.ruinsUntil || 0) + 12 && (s.flags.ruinsOpenings || 0) > 0, weight: 3 },
    { who: 'a man with a burned hand', speaker: 'marsh', text: '"Black Marsh," he says. "No sect, no law. You can buy anything there, if you can walk out of the gate with it."', teaches: 'place.black_marsh' },
    { who: 'a dock foreman', speaker: 'foreman', text: '"The Black Silk Trading House pays double for apprentices. Doesn\'t ask where you\'re from. Doesn\'t ask much at all."', teaches: 'sect.blacksilk' },
    { who: 'a silk buyer', speaker: 'silkbuyer', text: '"Black Silk? Merchants. The best in the province. Careful people. Rich people."', teaches: 'sect.blacksilk_merchants' },
    { who: 'a drunk at the docks', speaker: 'drunk', text: '"Black Silk," he slurs. "You owe them, you drink their tea, you don\'t wake up." Then he looks around, and stops talking, and leaves.', teaches: 'sect.blacksilk_devils' },
    { who: 'a grey monk with a bowl', speaker: 'monk2', text: '"We take orphans at Hollow Bell," the monk says. "They chant for the dead. It is a quiet life."', teaches: 'sect.hollowbell' },
    { who: 'a pill pedlar', speaker: 'pillpedlar', text: '"Crimson Furnace pills! Well, from a man who swept the Crimson Furnace floor." He winks. "They buy children who light up the stone, you know. Pay the family in silver."', teaches: 'sect.crimson' },
    { who: 'a boatman', speaker: 'boatman2', text: '"The people on the seven grey peaks are the Cold Pine," he says. "They\'re the ones who test the reed country children."', teaches: 'sect.coldpine' },
    { who: 'a scholar selling letters', speaker: 'scholar', text: '"There are four of them, the immortal houses. Four. They own the country the way a landlord owns a field."', teaches: 'world.four_sects' },
  ],
};

export function pickRumor(s: GameState, where: keyof typeof RUMORS): Rumor {
  const list = RUMORS[where].filter(r => !r.when || r.when(s));
  const total = list.reduce((n, r) => n + (r.weight || 1), 0);
  let x = rand(s) * total;
  for (const r of list) { x -= r.weight || 1; if (x < 0) return r; }
  return pick(s, list);
}
