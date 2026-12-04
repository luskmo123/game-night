// JIANGYUE — the mortal capital of the Qianyu Dynasty. Walls, avenues, an emperor nobody sees, and above it all,
// the sects. The old Golden Core ancestor lives (and dies) here. Later, Great Heng's envoys come to "absorb" the country.
import { defineScene, check, bump, stat, coins, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState } from '../../engine/state';
import { pick, randInt, chance } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { happened } from '../../engine/world';
import { layerOf } from '../../engine/cultivation';
import { learnHere, knows } from '../../engine/knowledge';
import { after } from './flow';
import { breathActions } from './walls';
import { ouyangService } from './chances';
import { westPass, hengRoad } from './abroad';
import { REVIEW_ACTIONS } from './review';

const back = (s: GameState, p = 0.3) => after(s, 'capital', p);

/** From Riverfork: two weeks by river boat. */
export const capitalTravel: ChoiceDef = {
  id: 'capital', text: 'Take a river boat east to the capital', style: 'withdraw', show: s => knows(s, 'place.capital') && !s.sect && ageYears(s) >= 15,
  hint: 'Two weeks. Coins go fast there.', run: s => {
    pass(s, 1); if (s.dead) return;
    s.location = 'capital';
    say(s, 'Two weeks east on a crowded boat. Then walls so long you lose sight of both ends, nine gates, and a city that smells of incense, horses and money.', 'narr', 'capital');
    learnHere(s, 'place.capital', 'observation'); chronicle(s, 'Came to Jiangyue, the capital.');
    back(s, 0.2);
  },
};

defineScene({
  id: 'capital',
  choices: () => [
    { id: 'work', text: 'Find work in the lower city', run: s => { say(s, pick(s, ['You carry sedan chairs for officials who never look out of the curtains.', 'You wash dishes in a restaurant where one meal costs what your village makes in a year.'])); coins(s, randInt(s, 4, 9)); pass(s, 1); back(s); } },
    { id: 'avenue', style: 'observe', text: 'Walk the Avenue of Nine Gates and listen', run: s => {
      const lines = [
        { t: '"The old one is in the Palace of Long Breath," a guard says, "behind four walls. They bring in a cart of medicine every morning and carry out a cart of something else every night."', k: 'world.ancestor', when: !happened(s, 'ancestorDead') },
        { t: 'Bells for the dead hang over the Palace of Long Breath, still. The old one is dead. The sects\' banners in the avenue have all been moved, as if by an earthquake.', k: 'world.ancestor_dead', when: happened(s, 'ancestorDead') },
        { t: '"Tier Nine," a foreign merchant says to his clerk, about the whole country, "and that is generous." The clerk laughs.', k: 'world.nation_tiers', when: true },
        { t: '"Four sects, one dying old man, and a hungry neighbour," a scholar says over his wine. "That is all Qianyu ever was."', k: 'world.four_sects', when: true },
      ].filter(l => l.when);
      const l = pick(s, lines); say(s, l.t); learnHere(s, l.k, 'overheard', { npcId: `capital:${l.k}` });
      pass(s, 1); back(s, 0.3);
    } },
    { id: 'exam', style: 'plain', text: 'Sit the imperial examination', show: s => s.char.learning >= 30 && !s.flags.examPassed, hint: 'Three days in a cell with a brush. Most fail.', run: s => {
      pass(s, 1); if (s.dead) return;
      if (check(s, s.char.learning + stat(s, 'comprehension') / 2, 85)) { s.flags.examPassed = true; coins(s, 80); say(s, 'Your name is on the wall, near the bottom. A clerk\'s post in a county office. A mortal\'s whole future, in one line of ink.', 'warm'); chronicle(s, 'Passed the imperial examination.'); }
      else say(s, 'Your name is not on the wall. Ten thousand names are not on the wall.');
      s.char.learning = Math.min(100, s.char.learning + 3); back(s, 0);
    } },
    { id: 'office', style: 'plain', text: 'Copy documents at the county office (a year)', show: s => !!s.flags.examPassed, run: s => { coins(s, randInt(s, 60, 120)); pass(s, 12, { quiet: true }); if (s.dead) return; say(s, 'A year of other people\'s taxes in your handwriting. It is a good life, people tell you. Nobody flies over the office.'); back(s, 0.3); } },
    { id: 'palace', style: 'observe', text: 'Stand outside the Palace of Long Breath', run: s => {
      if (happened(s, 'ancestorDead')) say(s, 'The gates are open. Inside, the courtyards are empty, and somebody has already stolen the bronze cranes from the roof. Four sect banners are nailed over the door, one on top of another.');
      else say(s, 'A great cold comes off the walls, even in summer. Sometimes the air over the palace shivers, the way air shivers over a road in the heat. Guards in grey stand along the wall without moving all day.');
      learnHere(s, 'world.ancestor', 'observation'); if (layerOf(s)) bump(s, 'sense', 1);
      pass(s, 1); back(s, 0.2);
    } },
    ouyangService,
    westPass, hengRoad, ...REVIEW_ACTIONS,
    ...breathActions(['The air in the capital is thin and full of incense. You breathe anyway, in a rented room over a tea house.'], 'The air in a city is thin. Three months.'),
    { id: 'rest', text: 'Rest', show: s => s.char.health < s.char.maxHealth * 0.7, run: s => { say(s, 'An inn with clean sheets. It costs a week of wages.'); coins(s, -3); s.char.health = Math.min(s.char.maxHealth, s.char.health + 6); pass(s, 1); back(s, 0.1); } },
    { id: 'leave', style: 'withdraw', text: 'Take a boat back west to Riverfork', run: s => { pass(s, 1); if (s.dead) return; s.location = 'riverfork'; after(s, 'riverfork', 0.2); } },
  ],
});

// ---------- Great Heng comes (world event, ~60 years after your birth) ----------
defineEvent({ id: 'capHeng', scene: 'cap.heng', pool: 'capital', weight: 8, once: true, cond: s => happened(s, 'greatHeng') });
defineScene({
  id: 'cap.heng',
  enter: s => {
    say(s, 'GREAT HENG', 'head', 'heng');
    say(s, 'Three people walk up the Avenue of Nine Gates at noon: an old woman and two servants carrying her parasol. Every sect banner in the avenue is taken down before they reach it. At the palace gate the heads of all four sects are waiting, on their knees.');
    say(s, '"Tier Nine," the old woman says, looking around, as if reading a price. "We will review it." That is all. The sect heads do not stand up until she is out of sight. One of them is weeping.');
    learnHere(s, 'world.nation_tiers', 'observation'); learnHere(s, 'world.great_heng', 'observation');
    chronicle(s, 'Saw the envoys of Great Heng walk into Jiangyue.');
  },
  choices: () => [
    { id: 'kneel', style: 'withdraw', text: 'Kneel with the crowd', run: s => { say(s, 'You kneel. Everyone kneels. Even the sects.'); back(s, 0); } },
    { id: 'look', style: 'observe', text: 'Try to sense how strong she is', show: s => layerOf(s) > 0, run: s => {
      say(s, 'You reach out with your senses, carefully, the way you would put a hand near a fire. There is no fire. There is no her. There is only a hole in the world the shape of an old woman, and for an instant it notices you.', 'death');
      learnHere(s, 'danger.realm_gap', 'experience'); bump(s, 'sense', 3); if (chance(s, 0.3)) { s.char.health = Math.max(1, s.char.health - 15); say(s, 'Your nose bleeds for an hour.'); }
      back(s, 0);
    } },
  ],
});
