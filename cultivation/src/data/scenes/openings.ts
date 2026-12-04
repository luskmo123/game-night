// The first scene of a life depends on the family (KNOWLEDGE §11): no fixed opening, many directions.
import { defineScene, goto, check, bump, hurt, coins, remember, stat, npc, meet, nameOf } from '../../engine/core';
import { say, chronicle, type GameState } from '../../engine/state';
import { chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { learnHere } from '../../engine/knowledge';
import { home } from './flow';

const toHome = (s: GameState) => goto(s, 'village');

// ---------- farmer: the steward and the debt ----------
defineScene({
  id: 'open.farmer',
  enter: s => {
    const f = npc(s, 'father');
    say(s, `The landlord's steward comes in the rain with two men and a ledger. Your father ${f.name} owes eleven baskets of rice from the bad year. He stands in the doorway with his hat in his hands and says nothing.`);
    say(s, 'Inside, your little brother is hiding under the bed. Your mother is counting the rice jar again, as if counting would make more.');
  },
  choices: () => [
    { id: 'labour', text: 'Step forward and offer to work off the debt in the steward\'s fields', style: 'mercy', hint: 'Half a year of someone else\'s mud.', run: s => {
      say(s, 'The steward looks you up and down like a mule. "Six months. You eat what the dogs eat." You go. You come back thinner and harder, and the debt is gone.');
      pass(s, 6); if (s.dead) return;
      s.char.martial += 3; bump(s, 'constitution', 2); remember(s, npc(s, 'father'), 'worked off my debt', 20, 3);
      chronicle(s, 'Worked six months in the landlord\'s fields to clear the family debt.');
      learnHere(s, 'danger.seniors', 'experience');
      toHome(s);
    } },
    { id: 'silent', text: 'Stay behind your father and let him handle it', run: s => {
      say(s, 'The steward takes the last of the seed rice and the brass lamp your mother got at her wedding. Your father thanks him. You will remember the sound of that thank-you for a long time.');
      coins(s, -s.char.coins); bump(s, 'daoHeart', 1); toHome(s);
    } },
    { id: 'hide', text: 'Run out the back and hide the rice jar in the reeds', style: 'deceive', run: s => {
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2, 55)) { say(s, 'The steward\'s men search and find nothing. Your family eats through the winter. Your father never mentions it, but he gives you the crispy bottom of the pot all winter.', 'warm'); remember(s, npc(s, 'father'), 'saved the rice', 15); }
      else { say(s, 'One of the men follows your footprints in the mud. He brings the jar back and breaks it on the doorstep. Then he breaks your nose.'); if (hurt(s, 10, 'Beaten by the landlord\'s men')) return; }
      toHome(s);
    } },
    { id: 'storyteller', text: 'Slip away to the shrine, where a travelling storyteller is talking about immortals', style: 'observe', run: s => {
      say(s, 'The storyteller is old and has one eye. "And the immortal stepped onto the wind," he says, "and the wind held him." The villagers laugh. An old woman spits in the dust. "Don\'t look up too long," she says. "The sky looks back."');
      learnHere(s, 'world.immortals', 'conversation', { npcId: 'storyteller' });
      learnHere(s, 'mystery.sky_saying', 'overheard', { npcId: 'old-woman' });
      say(s, 'When you get home the steward has been and gone. Your father does not ask where you were.');
      remember(s, npc(s, 'father'), 'ran off when the steward came', -10); toHome(s);
    } },
  ],
});

// ---------- smith: the blade that would not heat ----------
defineScene({
  id: 'open.smith',
  enter: s => say(s, 'A man in a travel-stained cloak leaves a broken blade at the forge, pays Old Gou in silver, and is gone before you see his face. Old Gou puts the blade in the fire. It does not heat. He leaves it there all night. In the morning it is still cold enough to frost your breath.'),
  choices: () => [
    { id: 'touch', text: 'Touch the blade when Old Gou isn\'t looking', style: 'observe', run: s => {
      say(s, 'It is so cold it burns. For a heartbeat something runs up your arm, a thin thread of winter, and is gone. You do not tell anyone. Your hand stays numb for three days.');
      bump(s, 'sense', 2); learnHere(s, 'world.immortals', 'observation'); s.flags.touchedBlade = true; toHome(s);
    } },
    { id: 'ask', text: 'Ask Old Gou what it is', run: s => {
      const g = meet(npc(s, 'master'))!;
      say(s, `Old Gou spits. "Mountain people's iron. Don't ask about the mountain people." He hits you for asking, but not hard. That night he drinks, which he never does.`);
      learnHere(s, 'danger.cultivators', 'conversation', { npcId: g.id }); remember(s, g, 'asked about the blade', 2); toHome(s);
    } },
    { id: 'steal', text: 'Take it and run to the county to sell it', style: 'ruthless', hint: 'The man paid in silver. He may come back for it.', run: s => {
      if (check(s, stat(s, 'luck'), 60)) {
        say(s, 'A pawnbroker in Qingli touches it, goes pale, and pays you forty copper to take it away from his counter. You walk home rich and frightened.');
        coins(s, 40); learnHere(s, 'place.qingli', 'observation'); remember(s, npc(s, 'master'), 'stole from the forge', -40, 4);
        chronicle(s, 'Stole a cold blade from Old Gou\'s forge and sold it in Qingli.'); s.char.karma += 1;
      } else {
        say(s, 'You don\'t get past the dike. Old Gou is waiting there in the dark. He doesn\'t say a word. He takes the blade, and then he takes your two front teeth.');
        if (hurt(s, 14, 'Beaten by Old Gou')) return; remember(s, npc(s, 'master'), 'tried to steal', -30, 4);
      }
      toHome(s);
    } },
  ],
});

// ---------- orphan: the bun cart, the river, and the monk ----------
defineScene({
  id: 'open.orphan',
  enter: s => {
    const f = meet(npc(s, 'friend'))!;
    say(s, `${f.name} wakes you under the shrine eaves before dawn. A baker's cart is coming down the lane, and the baker's boy is lazy. She grins at you with half her teeth.`);
    say(s, 'At the end of the lane, a grey-robed monk with a begging bowl is watching the two of you. He has been there since yesterday.');
  },
  choices: () => [
    { id: 'steal', text: 'Steal from the cart with her', style: 'ruthless', run: s => {
      const f = npc(s, 'friend');
      if (check(s, stat(s, 'sense') + stat(s, 'luck') / 2, 50)) { say(s, `Four buns, still warm. You eat yours in three bites. ${f.name} saves one of hers for later, then gives it to you that night.`, 'warm'); remember(s, f, 'stole together', 10); }
      else { say(s, `The baker catches ${f.name} by the hair. You run. You hear her screaming your name all the way to the river. She comes back three days later with a split lip and doesn't speak to you for a month.`); remember(s, f, 'ran and left me', -25, 4); }
      toHome(s);
    } },
    { id: 'monk', text: 'Walk up to the monk', style: 'observe', run: s => goto(s, 'open.monk') },
    { id: 'river', text: 'Leave with her for Riverfork, where the boatman says there is work', style: 'withdraw', hint: 'A week down the river. You have nothing to lose but the shrine eaves.', run: s => {
      say(s, 'You beg a ride on a reed barge for the price of carrying its cargo. Seven days later, you see more roofs than you have ever seen, and smell more people.', 'narr', 'riverfork');
      pass(s, 1); if (s.dead) return;
      s.location = 'riverfork'; npc(s, 'friend').place = 'riverfork';
      learnHere(s, 'place.riverfork', 'observation');
      chronicle(s, 'Left the shrine eaves for Riverfork City.');
      goto(s, 'riverfork');
    } },
  ],
});
defineScene({
  id: 'open.monk',
  enter: s => say(s, 'He is old, very clean, and his eyes are the colour of river water. "You hear things at night," he says. It is not a question. "Things other children do not hear." Then: "We take orphans at the temple. They chant for the dead. It is a quiet life, and there is rice."'),
  choices: () => [
    { id: 'go', text: 'Go with him', style: 'withdraw', hint: 'You don\'t know where the temple is. He doesn\'t say.', run: s => {
      learnHere(s, 'sect.hollowbell', 'conversation', { npcId: 'monk-recruiter' });
      s.flags.monkTookYou = true;
      goto(s, 'hb.arrive');
    } },
    { id: 'friend', text: 'Ask if your friend can come too', style: 'mercy', run: s => {
      const f = npc(s, 'friend');
      say(s, `The monk looks at ${f.name} for a long moment. "No," he says. "She does not hear anything." He waits for your answer.`);
      s.scene.data = { asked: true };
    } },
    { id: 'no', text: 'Back away and go to her instead', run: s => {
      remember(s, npc(s, 'friend'), 'stayed with me', 15, 3);
      say(s, 'The monk bows to you, a real bow, as if you were a grown man. The next morning he is gone. Sometimes, at night, you still hear things.');
      bump(s, 'sense', 1); toHome(s);
    } },
  ],
});

// ---------- merchant: the sister's marriage, and the house in Riverfork ----------
defineScene({
  id: 'open.merchant',
  enter: s => {
    const sis = npc(s, 'sister'), f = npc(s, 'father');
    say(s, `Your sister ${sis.name} is to be married to the county clerk, a man of fifty with three dead wives. She has stopped eating. Your father ${f.name} counts the betrothal silver twice a night.`);
    say(s, 'At dinner he says, between bites: "The Black Silk Trading House in Riverfork takes apprentices from good families. It pays the family for the honour."');
  },
  choices: () => [
    { id: 'help', text: 'Help your sister run away at night', style: 'mercy', hint: 'Your father will know who helped.', run: s => {
      const sis = npc(s, 'sister'), f = npc(s, 'father');
      if (check(s, stat(s, 'luck') + stat(s, 'sense') / 2, 50)) {
        say(s, `You steal the boat key from your father's belt. ${sis.name} squeezes your hand once at the water and is gone down the river. Your father beats you until the neighbours come. He never says her name again.`);
        remember(s, sis, 'helped me escape', 60, 5); remember(s, f, 'helped her escape', -50, 5); sis.place = 'gone';
        chronicle(s, `Helped ${sis.name} run away from her marriage.`); hurt(s, 8, 'Beaten by your father');
      } else { say(s, 'The dogs bark. Your father catches you both on the jetty. She is married a month early. She does not look at you at the wedding.'); remember(s, sis, 'failed me', -10); remember(s, f, 'tried to ruin the match', -30, 4); }
      toHome(s);
    } },
    { id: 'apprentice', text: 'Say you\'ll go to the trading house in Riverfork', style: 'bargain', hint: 'The family gets silver. You get a ledger and a bed.', run: s => {
      const f = npc(s, 'father');
      remember(s, f, 'went to the trading house', 25, 3);
      learnHere(s, 'sect.blacksilk', 'conversation', { npcId: f.id }); learnHere(s, 'sect.blacksilk_merchants', 'conversation', { npcId: f.id, trusted: true });
      say(s, 'Your father beams. Your mother cries in the kitchen. Your sister looks at you as if you have stepped off a cliff on purpose.');
      goto(s, 'bs.arrive');
    } },
    { id: 'quiet', text: 'Say nothing. Keep your head down.', run: s => { say(s, 'The wedding is in spring. Your sister does not cry at it. That is worse.'); toHome(s); } },
    { id: 'argue', text: 'Tell your father the clerk is a monster', style: 'force', run: s => {
      say(s, 'Your father puts down his chopsticks. "Monsters pay. Who else will pay?" Nobody eats the rest of the meal.');
      remember(s, npc(s, 'father'), 'shamed me at dinner', -15); remember(s, npc(s, 'sister'), 'spoke for me', 20, 3); toHome(s);
    } },
  ],
});

// ---------- scholar: the coughing father and the annals ----------
defineScene({
  id: 'open.scholar',
  enter: s => say(s, `Your father ${npc(s, 'father').name} coughs blood into the same rag he has used all winter. The moneylender wants forty copper. On the shelf, between your grandfather's exam essays, is a county annal nobody has opened in years.`),
  choices: () => [
    { id: 'read', text: 'Read the old annal by the lamp', style: 'observe', hint: 'Lamp oil costs money.', run: s => {
      coins(s, -1);
      say(s, 'Most of it is floods and tax quotas. But in the year of the great drought, a line in a different hand: "The children with light were taken north. Their families were given salt." Someone has tried to scrape it out.');
      learnHere(s, 'world.immortals_take', 'book', { itemId: 'county-annal' }); s.char.learning += 2; toHome(s);
    } },
    { id: 'sell', text: 'Sell your grandfather\'s essays to the county school', style: 'bargain', run: s => {
      say(s, 'The school pays well for a passed exam essay. The debt is paid. Your father finds the empty box and weeps without a sound.');
      coins(s, 30); remember(s, npc(s, 'father'), 'sold grandfather\'s essays', -20, 4); toHome(s);
    } },
    { id: 'copy', text: 'Walk to Qingli and offer to copy letters at the market', style: 'plain', run: s => {
      say(s, 'You set up on an upturned crate with your father\'s brush. By the end of the month you have written eleven letters home for men who cannot write, and learned more about Qingli than in twelve years.');
      pass(s, 1); if (s.dead) return; coins(s, 12); s.char.learning += 3; learnHere(s, 'place.qingli', 'observation');
      learnHere(s, 'people.boxer', 'observation'); say(s, `In the next stall, a man with forearms like roof beams breaks bricks for coin. People call him ${nameOf(s, 'boxer', 'Iron Arm Gao')}.`);
      toHome(s);
    } },
  ],
});

// ---------- hunter: the light that fell in the hills ----------
defineScene({
  id: 'open.hunter',
  enter: s => say(s, `Before dawn on the north slope, waiting for deer with your father ${npc(s, 'father').name}, you both see it: a light falling out of the sky into the far hills, slow, like a burning leaf. There is no sound. Your father puts his hand over your mouth.`),
  choices: () => [
    { id: 'follow', text: 'Go after the light', style: 'force', hint: 'Your father says no with his eyes.', run: s => { remember(s, npc(s, 'father'), 'went after the light', -5); goto(s, 'ev.crash'); } },
    { id: 'mark', text: 'Mark the place in your head and go home with your father', style: 'observe', run: s => {
      say(s, '"Whatever falls out of the sky," your father says on the way home, "you leave where it fell." He says nothing else all day.');
      learnHere(s, 'danger.cultivators', 'conversation', { npcId: 'father', trusted: true }); s.flags.knowsCrashPlace = s.t; toHome(s);
    } },
    { id: 'deer', text: 'Keep watching for deer', run: s => {
      if (chance(s, 0.5)) { say(s, 'A buck steps into the clearing as the light fades. Your father lets you take the shot. You hit it. That night the whole village eats.', 'warm'); coins(s, randInt(s, 6, 12)); s.char.martial += 2; remember(s, npc(s, 'father'), 'took my first deer', 15); }
      else say(s, 'Nothing comes. The forest is too quiet after the light, as if every animal is holding its breath.');
      toHome(s);
    } },
  ],
});

export { home };
