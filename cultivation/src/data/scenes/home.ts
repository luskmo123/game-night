// A HOME THAT LIVES (update 015). Pillar 2: mortal family grow old and die while you sit with your eyes
// closed. Pillar 8: rare warmth. The village has its own years: festivals, feuds, bandits, a headman,
// and, if you climb far enough, an immortal of its own. Children are born (events.ts ev.child) and then
// LIVE: fevers, the stone at twelve, weddings, grandchildren, and the question "where were you?".
import { defineScene, check, bump, coins, remember, npcDies, stat, addNpc, makeName, living, livesTo, freshName } from '../../engine/core';
import { say, chronicle, ageYears, type GameState, type Npc } from '../../engine/state';
import { pick, chance, randInt } from '../../engine/rng';
import { pass } from '../../engine/time';
import { defineEvent } from '../../engine/events';
import { layerOf, inFoundation, inCore } from '../../engine/cultivation';
import { learnHere, knowsTerm } from '../../engine/knowledge';
import { startFight, defineFoe } from '../../engine/combat';
import { rankOf } from '../careers';
import { after } from './flow';

const back = (s: GameState, p = 0) => after(s, 'village', p);
const atHome = (s: GameState) => (s.location === 'village' || s.location === 'county') && !s.sect;
const ageOf = (s: GameState, n: Npc) => Math.floor((s.t - n.bornT) / 12);
const kids = (s: GameState) => living(s, n => n.role === 'child' && n.family);
/** Everyone you are married to (any number, if each of them said yes: update 020). */
export const spouses = (s: GameState) => living(s, n => n.role === 'spouse');
const spouse = (s: GameState) => spouses(s)[0];
const sp = (s: GameState) => s.npcs[s.scene.data!.sp];
const pastQi = (s: GameState) => inFoundation(s) || inCore(s);
const qi = (s: GameState) => (knowsTerm(s, 'qi') ? 'qi' : 'the cold inside you');
const kidAt = (s: GameState, lo: number, hi: number, flag?: string) => kids(s).find(n => { const a = ageOf(s, n); return a >= lo && a <= hi && (!flag || !s.flags[`kid:${n.id}:${flag}`]); });
const theKid = (s: GameState) => s.npcs[s.scene.data!.kid];

// ---------- the long absence: coming home after years away ----------
/** Called from flow.after when you are home. Notices how long you were gone. */
export function noticeHome(s: GameState) {
  if (!atHome(s)) { if (s.flags.firstAwayT === undefined && s.t > 0) s.flags.firstAwayT = s.t; return; }
  const last = s.flags.lastHomeT;
  if (last !== undefined && s.t - last >= 96 && (spouse(s) || kids(s).length)) { s.flags.homecoming = Math.floor((s.t - last) / 12); s.flags.awayYears = (s.flags.awayYears || 0) + s.flags.homecoming; }
  s.flags.lastHomeT = s.t;
}
defineScene({
  id: 'fam.home',
  enter: s => {
    const y = s.flags.homecoming; delete s.flags.homecoming;
    say(s, 'HOME', 'head', 'homecoming');
    say(s, `${y} years. The dike is the same. The willow is bigger. Children you have never seen stop playing to look at you, and run to tell someone.`);
    for (const sp of spouses(s)) {
      if (sp.opinion >= 40) { say(s, `${sp.name} is at the door, older, grey at the temples, holding a broom as if about to sweep you away. "${y} years," ${sp.name} says. "The roof leaks. Fix it." Then nothing else for a long time, and neither of you lets go.`, 'warm'); remember(s, sp, 'came home', 10); }
      else { say(s, `${sp.name} is at the door. Behind ${sp.name}, inside the house you built, a stranger is eating at your table. Nobody says anything. There is nothing that would help.`, 'death'); sp.role = 'remarried'; sp.family = false; chronicle(s, `Came home after ${y} years. ${sp.name} had not waited.`); }
    }
    for (const k of kids(s)) { const a = ageOf(s, k); say(s, a >= 16 ? `${k.name} is ${a} now, taller than you, and bows to you the way one bows to a guest.` : `${k.name} hides behind the door and looks at you as if you were a story someone told.`); remember(s, k, 'a parent who was gone', -8); }
  },
  choices: () => [
    { id: 'stay', style: 'mercy', text: 'Stay a year, and do nothing but be here', run: s => { pass(s, 12, { quiet: true }); if (s.dead) return; for (const k of kids(s)) remember(s, k, 'stayed a whole year', 12, 3); for (const sp of spouses(s)) remember(s, sp, 'stayed a whole year', 10, 3); say(s, 'A year of mending roofs and eating together. It is not enough. It is something.', 'warm'); bump(s, 'daoHeart', 2); back(s); } },
    { id: 'go', style: 'withdraw', text: 'Leave money on the table, and go back to your path', run: s => { coins(s, -Math.min(s.char.coins, 50)); say(s, 'You leave what you have. Nobody stops you at the door. That is the worst part.'); back(s); } },
  ],
});

// ---------- children ----------
defineEvent({ id: 'famFever', scene: 'fam.fever', pool: 'village', weight: 3, cooldown: 48, cond: s => atHome(s) && !!kidAt(s, 1, 9) });
defineScene({
  id: 'fam.fever',
  enter: s => { const k = kidAt(s, 1, 9)!; s.scene.data = { kid: k.id }; say(s, `${k.name} is burning with fever. Small hands, too hot to hold. The old women look at each other and do not say anything, which is how you know.`, 'narr', 'sickbed'); },
  choices: () => [
    { id: 'sit', style: 'mercy', text: 'Sit up with them, all night, every night', run: s => fever(s, 0.72, 'You sit up nine nights.') },
    { id: 'doctor', style: 'bargain', text: 'Send for the county doctor (40 copper)', req: s => s.char.coins < 40 ? 'Requires: 40 copper' : null, run: s => { coins(s, -40); fever(s, 0.88, 'The county doctor comes on a mule, grumbling, and stays three days.'); } },
    { id: 'treat', style: 'plain', text: 'Treat them yourself', show: s => rankOf(s, 'physician') >= 2, run: s => fever(s, 0.95, 'You know this fever. You have lost to it before. Not this time, you tell it.') },
    { id: 'qi', style: 'force', text: s => `Push ${qi(s)} into the small body`, show: s => layerOf(s) >= 1 || pastQi(s), hint: 'A mortal body is a paper lantern. You are a fire.', run: s => {
      if (check(s, stat(s, 'comprehension') + (pastQi(s) ? 30 : layerOf(s) * 2), 60)) { say(s, 'You go in as gently as you have ever done anything. The fever breaks like ice on a river. For a moment, under your palm, something in the child answers.', 'warm'); s.flags[`kid:${theKid(s).id}:touched`] = true; remember(s, theKid(s), 'you saved me', 20, 5); back(s); }
      else { const k = theKid(s); say(s, 'It is too much. You feel it go wrong the instant it goes in.', 'death'); npcDies(s, k, 'Died when a parent tried to save them with qi'); bump(s, 'daoHeart', -10); chronicle(s, `Killed ${k.name} trying to save them.`); back(s); }
    } },
  ],
});
function fever(s: GameState, p: number, line: string) {
  pass(s, 1); if (s.dead) return;
  const k = theKid(s);
  if (chance(s, p)) { say(s, `${line} On the last morning ${k.name} asks for rice. You have never heard anything so beautiful.`, 'warm'); remember(s, k, 'you sat with me', 10, 4); }
  else { say(s, `${line} It is not enough. ${k.name} goes quiet in the hour before dawn, the way the old women knew.`, 'death'); npcDies(s, k, 'A fever, as a small child'); bump(s, 'daoHeart', -4); }
  back(s);
}

defineEvent({ id: 'famTest', scene: 'fam.test', pool: 'village', weight: 8, cond: s => atHome(s) && !!kidAt(s, 12, 15, 'tested') });
defineScene({
  id: 'fam.test',
  enter: s => {
    const k = kidAt(s, 12, 15, 'tested')!; s.scene.data = { kid: k.id }; s.flags[`kid:${k.id}:tested`] = true;
    const p = 0.2 + (s.char.roots.kind !== 'none' ? 0.15 : 0) + (s.flags[`kid:${k.id}:touched`] ? 0.2 : 0);
    s.scene.data.root = chance(s, p);
    say(s, `The mountain people come to Qingli to test the children, as they did when you were twelve. ${k.name} stands in the row in a clean shirt you bought for it.`, 'narr', 'test');
    say(s, s.scene.data.root ? `${k.name} touches the black stone, and it lights. Grey-green, faint, unmistakable. The man in grey looks up from his book, at ${k.name}, and then, for a long moment, at you.` : `${k.name} touches the black stone. Nothing. The next child is already stepping forward.`);
  },
  choices: s => s.scene.data?.root ? [
    { id: 'sect', style: 'withdraw', text: 'Let the mountain take them', hint: 'Most who go up do not come down. Some do, and they are different.', run: s => { const k = theKid(s); k.place = 'coldpine'; k.family = true; k.layer = 0.5; k.growth = 0.5 + (s.flags[`kid:${k.id}:touched`] ? 0.2 : 0); say(s, `${k.name} goes up the mountain road with the others and does not look back. You stand at the bottom until it is dark.`); chronicle(s, `${k.name} was taken by the mountain.`); back(s); } },
    { id: 'teach', style: 'mercy', text: 'Refuse them, and teach your child yourself', show: s => !!s.char.manual, hint: 'You know a way to breathe. It is not much of one.', run: s => { const k = theKid(s); k.layer = 0.3; k.growth = 0.4; s.flags.taughtKid = k.id; say(s, `The man in grey shrugs and writes something down. That night you sit ${k.name} on the floor and show them how to breathe. "Like this," you say. "Don't tell anyone."`, 'warm'); remember(s, k, 'taught me to breathe', 15, 5); chronicle(s, `Began teaching ${k.name} to breathe.`); back(s); } },
    { id: 'hide', style: 'deceive', text: 'Grab their hand off the stone and say it was a trick of the light', run: s => {
      const k = theKid(s);
      if (check(s, stat(s, 'luck') + s.char.learning / 2, 65)) { say(s, `The man in grey looks at you for a long time. Then he writes nothing. ${k.name} grows up a farmer, and never knows, and is happy, mostly.`, 'warm'); }
      else { say(s, `"I saw what I saw," the man in grey says, and two others take ${k.name} by the arms. You are given a coin for the trouble.`, 'death'); k.place = 'coldpine'; k.layer = 0.5; k.growth = 0.5; coins(s, 1); }
      back(s);
    } },
  ] : [
    { id: 'home', style: 'mercy', text: 'Walk them home', run: s => { say(s, `${theKid(s).name} cries all the way home. You are relieved, and ashamed of being relieved, and you do not say either.`); back(s); } },
  ],
});

defineEvent({ id: 'famWed', scene: 'fam.wed', pool: 'village', weight: 4, cond: s => atHome(s) && !!kidAt(s, 18, 26, 'wed') });
defineScene({
  id: 'fam.wed',
  enter: s => { const k = kidAt(s, 18, 26, 'wed')!; s.scene.data = { kid: k.id }; s.flags[`kid:${k.id}:wed`] = s.t; say(s, `${k.name} wants to marry. A family from the next village, decent, poor. The go-between sits in your house drinking your tea and talking about the dowry.`, 'narr', 'marriage'); },
  choices: () => [
    { id: 'pay', style: 'mercy', text: 'Pay a dowry they will remember (80 copper)', req: s => s.char.coins < 80 ? 'Requires: 80 copper' : null, run: s => { coins(s, -80); remember(s, theKid(s), 'gave me a good wedding', 15, 4); say(s, 'Five tables, a hired drum, red paper on every door. Everyone gets drunk. You dance, badly, and your child laughs at you in front of everyone.', 'warm'); back(s); } },
    { id: 'plain', style: 'plain', text: 'A plain wedding', run: s => { say(s, 'Three tables and borrowed bowls, the way yours was.'); back(s); } },
    { id: 'forbid', style: 'ruthless', text: 'Forbid it', run: s => { const k = theKid(s); remember(s, k, 'forbade my marriage', -30, 6); say(s, `${k.name} marries anyway, in the next village, and does not invite you.`); back(s); } },
  ],
});
defineEvent({ id: 'famGrand', scene: 'fam.grand', pool: 'village', weight: 4, cond: s => atHome(s) && kids(s).some(k => s.flags[`kid:${k.id}:wed`] && s.t - s.flags[`kid:${k.id}:wed`] >= 18 && !s.flags[`kid:${k.id}:grand`]) });
defineScene({
  id: 'fam.grand',
  enter: s => {
    const k = kids(s).find(k => s.flags[`kid:${k.id}:wed`] && s.t - s.flags[`kid:${k.id}:wed`] >= 18 && !s.flags[`kid:${k.id}:grand`])!; s.flags[`kid:${k.id}:grand`] = true;
    const sex = chance(s, 0.5) ? 'male' : 'female';
    const g = addNpc(s, 'grandchild', sex, 0, 'new', true, freshName(s, sex, s.char.name.split(' ')[0]), `grand-${s.t}`); g.opinion = 50;
    say(s, `${k.name} puts a baby in your arms. "${g.name}," ${k.name} says. "We named it after the old way, the way you would have." It is very light. You did not know you were old until this moment.`, 'warm', 'birth');
    chronicle(s, `Held my grandchild, ${g.name}.`);
  },
  choices: () => [{ id: 'hold', style: 'mercy', text: 'Hold the baby', run: s => { bump(s, 'daoHeart', 2); back(s); } }],
});
defineEvent({ id: 'famResent', scene: 'fam.resent', pool: 'village', weight: 4, cond: s => atHome(s) && kids(s).some(k => ageOf(s, k) >= 16 && k.opinion < 30 && !s.flags[`kid:${k.id}:resent`]) });
defineScene({
  id: 'fam.resent',
  enter: s => {
    const k = kids(s).find(k => ageOf(s, k) >= 16 && k.opinion < 30 && !s.flags[`kid:${k.id}:resent`])!; s.scene.data = { kid: k.id }; s.flags[`kid:${k.id}:resent`] = true;
    say(s, `${k.name} finds you on the dike at dusk. "They say you had your reasons," ${k.name} says, without looking at you. "I don't want to hear them. I only want to know one thing. Where were you?"`);
  },
  choices: () => [
    { id: 'truth', style: 'plain', text: 'Tell them the truth: about the path, and what it costs', show: s => layerOf(s) >= 1 || pastQi(s), run: s => {
      const k = theKid(s); say(s, `You tell ${k.name} everything. It takes all night. At the end ${k.name} says, "So you chose that over us," and it is not a question, and it is not wrong.`); remember(s, k, 'told me the truth', 10, 4); back(s);
    } },
    { id: 'sorry', style: 'mercy', text: 'Say you are sorry, and stay', run: s => { pass(s, 6); if (s.dead) return; remember(s, theKid(s), 'said sorry and stayed', 20, 5); say(s, 'Half a year of small things: mending, fishing, nothing. One evening your child laughs at something you said. You hold on to that.', 'warm'); back(s); } },
    { id: 'money', style: 'withdraw', text: 'Give them money', run: s => { const n = Math.min(s.char.coins, 100); coins(s, -n); remember(s, theKid(s), 'paid me instead', -5); say(s, `${theKid(s).name} takes it. "That is what I expected," ${theKid(s).name} says.`); back(s); } },
  ],
});
defineEvent({ id: 'famClimber', scene: 'fam.climber', pool: 'village', weight: 3, cond: s => atHome(s) && kids(s).some(k => (k.layer || 0) >= 3 && !s.flags[`kid:${k.id}:climbed`]) });
defineScene({
  id: 'fam.climber',
  enter: s => {
    const k = kids(s).find(k => (k.layer || 0) >= 3 && !s.flags[`kid:${k.id}:climbed`])!; s.flags[`kid:${k.id}:climbed`] = true;
    say(s, k.place === 'coldpine' ? `A letter from the mountain, in ${k.name}'s hand, which has become very neat. "Third layer," it says, and then a long list of things you do not understand, and then, at the bottom, smaller: "Is the willow still there?"` : `${k.name} sits beside you on the floor one morning, breathing, and you feel it: a wall, given way. Your child is past the third layer. Your child is past where you were at that age.`, 'warm');
    learnHere(s, 'cult.qi_refining', 'observation'); chronicle(s, `${k.name} broke through the third layer.`);
  },
  choices: () => [{ id: 'ok', text: 'Go on', run: s => back(s) }],
});

// ---------- the one you married ----------
const greying = (s: GameState) => spouses(s).find(n => ageOf(s, n) >= 48 && !s.flags[`young:${n.id}`] && n.place === s.location);
defineEvent({ id: 'famYoung', scene: 'fam.young', pool: 'village', weight: 5, cooldown: 12, cond: s => atHome(s) && !!greying(s) && (layerOf(s) >= 6 || pastQi(s)) });
defineScene({
  id: 'fam.young',
  enter: s => { const n = greying(s)!; s.scene.data = { sp: n.id }; s.flags[`young:${n.id}`] = true; const sp = n; say(s, `${sp.name} is pulling grey hairs at the window. Then ${sp.name} turns and looks at you, at your face, for a long time. "Why don't you get old?" ${sp.name} asks. Not angry. Frightened.`, 'narr', 'whitehair'); },
  choices: () => [
    { id: 'truth', style: 'plain', text: 'Tell the truth', run: s => { const p = sp(s); say(s, `You tell ${p.name}. ${p.name} listens to all of it, then says: "So I will get old, and you will watch." You say yes. ${p.name} goes back to the window and pulls another grey hair, and another.`); remember(s, p, 'told me the truth', 5, 4); back(s); } },
    { id: 'lie', style: 'deceive', text: '"Good luck," you say. "My grandmother was the same."', run: s => { say(s, 'It is not believed. It is accepted, which is different, and lasts longer.'); back(s); } },
    { id: 'leave', style: 'withdraw', text: 'Leave, so they do not have to watch', run: s => { const p = sp(s); remember(s, p, 'left so I would not have to watch', -20, 6); say(s, `You go in the night. You tell yourself it is for ${p.name}. It is half true.`); s.location = 'riverfork'; after(s, 'riverfork', 0); } },
  ],
});
const ending = (s: GameState) => spouses(s).find(n => n.place === s.location && ageOf(s, n) >= Math.max(58, livesTo(n) - 3));
defineEvent({ id: 'famLast', scene: 'fam.last', pool: 'village', weight: 30, cond: s => atHome(s) && !!ending(s) });
defineScene({
  id: 'fam.last',
  enter: s => { const sp = ending(s)!; s.scene.data = { sp: sp.id }; say(s, `${sp.name} cannot get up any more. The old women come and go. Everyone knows. ${sp.name} knows, and asks for the window open, and for you.`, 'narr', 'longhut'); },
  choices: () => [
    { id: 'stay', style: 'mercy', text: 'Sit with them until the end', run: s => {
      pass(s, 2); const p = sp(s); if (s.dead || !p?.alive) { back(s); return; }
      say(s, `Two months. You talk about the house that leans east, the three tables, the first winter. On the last night ${p.name} holds your hand and says your name, the way it was said at the beginning, and then does not say anything.`, 'warm');
      npcDies(s, p, 'Old age, at home, holding your hand'); bump(s, 'daoHeart', 6); chronicle(s, `${p.name} died at home. I was there.`); back(s);
    } },
    { id: 'go', style: 'withdraw', text: 'Your wall will not wait. Go back to your breathing', show: s => layerOf(s) >= 1 || pastQi(s), run: s => {
      const p = sp(s); npcDies(s, p, 'Old age, waiting'); s.flags.regretSpouse = p.id; bump(s, 'daoHeart', -6);
      say(s, `You sit with your eyes closed for a season. When you open them, ${p.name} has been in the ground a month. The neighbours tell you ${p.name} asked for you, at the end, and then stopped asking.`, 'death');
      chronicle(s, `${p.name} died while I sat with my eyes closed.`); back(s);
    } },
  ],
});

// ---------- the village's own years ----------
defineEvent({ id: 'vilFestival', scene: 'vil.festival', pool: 'village', weight: 2, cooldown: 30, cond: s => atHome(s) && ageYears(s) >= 8 });
defineScene({
  id: 'vil.festival',
  enter: s => say(s, 'The lantern festival. Paper lanterns on the dike, a hired opera troupe from the county, a wrestling ring marked out with rope, and a blind fortune teller who is not blind.', 'narr', 'festival'),
  choices: () => [
    { id: 'walk', style: 'mercy', text: s => spouse(s) ? `Walk the dike with ${spouse(s)!.name}` : s.npcs.sweetheart?.alive && s.npcs.sweetheart.met ? `Walk the dike with ${s.npcs.sweetheart.name}` : 'Walk the dike alone, watching the lanterns', run: s => {
      const n = spouse(s) || (s.npcs.sweetheart?.alive && s.npcs.sweetheart.met ? s.npcs.sweetheart : undefined);
      if (n) { remember(s, n, 'the lantern festival', 8, 3); say(s, `You buy ${n.name} a lantern shaped like a carp. It burns down before you get home. Neither of you minds.`, 'warm'); } else say(s, 'The lanterns float out over the marsh, one by one, and go out, one by one.');
      back(s);
    } },
    { id: 'wrestle', style: 'force', text: 'Step into the wrestling ring', hint: 'A pig for the winner.', run: s => {
      if (pastQi(s) || layerOf(s) >= 4) { say(s, 'You hold back. You hold back so much it hurts. You still throw the county champion out of the ring and into the crowd. Nobody cheers. They are afraid.'); learnHere(s, 'danger.realm_gap', 'observation'); }
      else if (check(s, s.char.martial + stat(s, 'constitution') / 2, 60)) { say(s, 'You win the pig. You carry it home on your shoulders. The whole village follows, singing.', 'warm'); coins(s, 25); s.char.martial = Math.min(100, s.char.martial + 1); }
      else { say(s, 'A smith\'s son throws you into the mud. Everyone laughs, including you, eventually.'); }
      back(s);
    } },
    { id: 'fortune', style: 'observe', text: 'Pay the fortune teller (3 copper)', req: s => s.char.coins < 3 ? 'Requires: 3 copper' : null, run: s => {
      coins(s, -3);
      const f = pick(s, [{ t: '"You will travel," she says, "east, to where the emperor sits." Everyone is told that. You go home thinking about the capital anyway.', k: 'place.capital' }, { t: '"There is a market in the marsh," she says, quietly, "where people like the man on the air buy and sell." She will not say more.', k: 'place.black_marsh' }, { t: '"You will live long," she says, and then looks at your hand again, and frowns, and gives you back your coins.', k: '' }]);
      say(s, f.t); if (f.k) learnHere(s, f.k, 'conversation', { npcId: 'fortune-teller' }); back(s);
    } },
  ],
});
defineEvent({ id: 'vilFeud', scene: 'vil.feud', pool: 'village', weight: 3, once: true, cond: s => atHome(s) && ageYears(s) >= 16 && !pastQi(s) });
defineScene({
  id: 'vil.feud',
  enter: s => say(s, 'In the dry month the Zhao family dams the channel above your field. Their rice is green. Yours is yellow. Old Zhao sits on the dam with his three sons, eating melon.', 'narr', 'feud'),
  choices: () => [
    { id: 'fight', style: 'force', text: 'Break the dam with a hoe, and let them come', run: s => startFight(s, 'zhaoSons') },
    { id: 'county', style: 'plain', text: 'Take it to the county magistrate (30 copper)', req: s => s.char.coins < 30 ? 'Requires: 30 copper' : null, run: s => {
      coins(s, -30); if (check(s, s.char.learning + (rankOf(s, 'official') >= 0 ? 20 : 0), 55)) { say(s, 'The magistrate rules for you. The dam comes down. Old Zhao spits when you pass, for the rest of his life.'); s.flags.zhaoFeud = true; }
      else say(s, 'The magistrate rules for Zhao, who paid more. Your rice dies.');
      back(s);
    } },
    { id: 'share', style: 'mercy', text: 'Offer to share the water, day and night about', run: s => { if (chance(s, 0.6)) { say(s, 'Old Zhao looks at you a long time, then nods. In the winter his wife sends you a jar of pickled melon.', 'warm'); bump(s, 'daoHeart', 2); } else { say(s, 'He laughs. The rice dies. You go to the next village and carry other people\'s sacks.'); coins(s, -10); } back(s); } },
  ],
});
defineFoe({
  id: 'zhaoSons', name: 'the Zhao sons', kind: 'mortal', power: 24, hp: 50, speed: 30, lethal: false, human: false,
  trick: 'Throw a bucket of marsh mud', deathCause: 'Beaten to death over a water channel',
  hits: ['A carrying pole across your back.', 'Two of them hold you; the third does the rest.', 'A fist from a man who has carried rice all his life.'],
  misses: ['You slip in the mud, and so does he.', 'The old man shouts at them to stop. Not very loudly.'],
  end: (s, how) => {
    s.flags.zhaoFeud = true;
    if (how === 'won' || how === 'foeFled') { say(s, 'The dam goes down. The water comes. The Zhao sons limp home. The feud begins, the way they all do.'); bump(s, 'daoHeart', 1); }
    else say(s, 'You wake up in your own field, in the mud. The dam is still there.');
    back(s);
  },
});
defineEvent({ id: 'vilZhao', scene: 'vil.zhao', pool: 'village', weight: 2, cooldown: 60, cond: s => atHome(s) && !!s.flags.zhaoFeud });
defineScene({
  id: 'vil.zhao',
  enter: s => say(s, pick(s, ['Your barn burns in the night. Nobody saw anything. The Zhao sons are at the funeral of a cousin in the next county, with forty witnesses.', 'Your ox is found in the marsh with its legs broken. The Zhao boys are very sorry to hear it.'])),
  choices: () => [
    { id: 'end', style: 'mercy', text: 'Go to Old Zhao and end it', run: s => { if (check(s, stat(s, 'daoHeart') + s.char.learning / 3, 60)) { delete s.flags.zhaoFeud; say(s, 'You drink with him until both of you cry about your fathers. In the morning it is over.', 'warm'); } else say(s, 'He will not open the door.'); back(s); } },
    { id: 'answer', style: 'ruthless', text: 'Answer it the same way', run: s => { s.char.karma += 0.5; say(s, 'Their granary burns. You were at the tea shed with thirty witnesses.'); back(s); } },
  ],
});
defineEvent({ id: 'vilBandits', scene: 'vil.bandits', pool: 'village', weight: 2, cooldown: 72, cond: s => atHome(s) && ageYears(s) >= 14 && !s.world.villageBurned });
defineScene({
  id: 'vil.bandits',
  enter: s => say(s, 'Twelve riders from the hills sit their horses at the end of the dike. Their leader has a red sash and a voice that carries. "Half the grain," he calls. "By sundown. Or we take all of it, and the girls."', 'narr', 'bandits'),
  choices: () => [
    { id: 'pay', style: 'withdraw', text: 'Help the headman count out half the grain', run: s => { coins(s, -Math.min(s.char.coins, 15)); say(s, 'The village eats thin all winter. Two old people do not see spring.'); back(s); } },
    { id: 'men', style: 'force', text: 'Gather the young men with hoes and fight', show: s => !pastQi(s) && layerOf(s) < 3, run: s => startFight(s, 'hillRiders') },
    { id: 'alone', style: 'force', text: 'Walk out to them alone', show: s => pastQi(s) || layerOf(s) >= 3, hint: 'They are mortals.', run: s => {
      say(s, 'You walk down the dike. The leader laughs, and raises his sword, and then something in his face changes, the way a dog\'s face changes when it smells a tiger. They are gone before you reach them. One horse is left behind, trembling.');
      s.flags.villageGuardian = (s.flags.villageGuardian || 0) + 1; learnHere(s, 'danger.realm_gap', 'observation'); chronicle(s, 'Drove off the hill riders alone.'); back(s);
    } },
    { id: 'kill', style: 'ruthless', text: 'Walk out to them, and leave none of them alive', show: s => pastQi(s) || layerOf(s) >= 5, run: s => {
      s.char.karma += 3; s.flags.villageGuardian = (s.flags.villageGuardian || 0) + 1;
      say(s, 'It takes less time than it took them to ride down from the hills. The village stays inside. Afterwards nobody will meet your eyes, not even the girls they came for.', 'death'); chronicle(s, 'Killed twelve hill riders at the end of the dike.'); back(s);
    } },
  ],
});
defineFoe({
  id: 'hillRiders', name: 'the riders from the hills', kind: 'mortal', power: 34, hp: 70, speed: 40, lethal: true, human: true, talk: 'bribe', bribe: 30, fleesAt: 0.35,
  trick: 'Light the reeds between you', deathCause: 'Killed by hill riders defending the village',
  hits: ['A sword from horseback.', 'A horse, all of it, into you.', 'An arrow from somewhere.'],
  misses: ['A hoe in the horse\'s face.', 'The reeds hide you.'],
  end: (s, how) => {
    if (how === 'won' || how === 'foeFled' || how === 'killed' || how === 'robbed') { say(s, 'They ride away, fewer. Three village boys are dead in the reeds. The headman bows to you, which he has never done to anyone.'); s.flags.villageGuardian = (s.flags.villageGuardian || 0) + 1; bump(s, 'daoHeart', 2); }
    else if (how === 'talked') say(s, 'They take the bribe and half the grain.');
    else say(s, 'They take all of it.');
    back(s);
  },
});
defineEvent({ id: 'vilHeadman', scene: 'vil.headman', pool: 'village', weight: 3, once: true, cond: s => atHome(s) && ageYears(s) >= 35 && ((s.flags.villageGuardian || 0) >= 1 || s.char.learning >= 40 || rankOf(s, 'physician') >= 2) });
defineScene({
  id: 'vil.headman',
  enter: s => say(s, 'The old headman dies in the winter. In the spring the elders come to your door, all of them, with a jar of wine and the village seal wrapped in red cloth.'),
  choices: () => [
    { id: 'yes', style: 'plain', text: 'Take the seal', run: s => { s.flags.headman = s.t; chronicle(s, 'Became headman of the village.'); say(s, 'Taxes, quarrels, the dike, the dead. Everything that goes wrong is yours now.'); back(s); } },
    { id: 'no', style: 'withdraw', text: 'Send them to someone else', run: s => { say(s, 'They go to the Zhao house. You will regret that.'); back(s); } },
  ],
});
defineEvent({ id: 'vilHeadYear', scene: 'vil.headyear', pool: 'village', weight: 3, cooldown: 12, cond: s => atHome(s) && !!s.flags.headman });
defineScene({
  id: 'vil.headyear',
  enter: s => { const d = pick(s, ['tax', 'widow', 'thief']); s.scene.data = { d }; say(s, { tax: 'The county wants the grain tax early. The village does not have it.', widow: 'A widow says her late husband\'s brother has taken her field. The brother brought a chicken.', thief: 'A boy is caught stealing rice. The family he stole from wants his hand.' }[d]!); },
  choices: s => s.scene.data?.d === 'tax' ? [
    { id: 'pay', style: 'mercy', text: 'Pay the difference yourself (40 copper)', req: s => s.char.coins < 40 ? 'Requires: 40 copper' : null, run: s => { coins(s, -40); bump(s, 'daoHeart', 1); say(s, 'Nobody knows. That is how you wanted it.'); back(s); } },
    { id: 'squeeze', style: 'ruthless', text: 'Squeeze it out of the poorest houses', run: s => { coins(s, 10); s.char.karma += 0.5; say(s, 'The tax is paid. A family leaves for Riverfork in the night.'); back(s); } },
  ] : s.scene.data?.d === 'widow' ? [
    { id: 'widow', style: 'mercy', text: 'Give the field back to the widow', run: s => { say(s, 'She weeps. The brother takes his chicken home.'); back(s); } },
    { id: 'brother', style: 'bargain', text: 'Eat the chicken', run: s => { s.char.karma += 0.5; say(s, 'It is a good chicken.'); back(s); } },
  ] : [
    { id: 'mercy', style: 'mercy', text: 'Make the boy work off the rice', run: s => { say(s, 'He works it off. Twenty years later he is the best farmer in the village.', 'warm'); back(s); } },
    { id: 'hand', style: 'ruthless', text: 'Let the family have the hand', run: s => { s.char.karma += 1; say(s, 'The whole village watches. Nobody steals again for a long time.', 'death'); back(s); } },
  ],
});
defineEvent({ id: 'vilImmortal', scene: 'vil.immortal', pool: 'village', weight: 3, cooldown: 30, cond: s => atHome(s) && pastQi(s) });
defineScene({
  id: 'vil.immortal',
  enter: s => {
    const r = pick(s, ['drought', 'wolf', 'children']); s.scene.data = { r };
    say(s, s.flags.villageImmortal ? 'The village comes to you again, as it comes to the shrine.' : 'The village elders come to your house in their best clothes and kneel in the mud outside your door. They call you "Immortal". Nobody has ever said your name with that much fear.', 'narr', 'kneel');
    say(s, { drought: 'There has been no rain for three months. The marsh is cracking. They ask you to make it rain.', wolf: 'A wolf the size of an ox has come down from the hills. It took the Li boy. They ask you to kill it.', children: 'They have brought their children, scrubbed and frightened, in a row. They ask you to take one, any one, as a disciple.' }[r]!);
  },
  choices: s => [
    { id: 'help', style: 'mercy', text: { drought: 'Call the rain', wolf: 'Go up into the hills after it', children: 'Look at each child, properly' }[s.scene.data!.r as string] || 'Help them', run: s => {
      const r = s.scene.data!.r; s.flags.villageImmortal = true;
      if (r === 'wolf') { startFight(s, 'wolf', { name: 'the wolf king', power: 120, hp: 120, speed: 70 }); return; }
      if (r === 'drought') { s.char.qi = Math.floor(s.char.qi * 0.85); say(s, 'You stand on the dike for a day and a night pulling at the sky. It costs you more than you thought you had. On the second morning, rain.', 'warm'); chronicle(s, 'Called rain for my village.'); }
      else { const ok = chance(s, 0.3); say(s, ok ? 'One girl, at the end of the row, looks back at you without fear. When you touch her wrist, something answers. You take her.' : 'You look at every one of them. Nothing answers. You send them home. Their parents bow anyway, as if you had done something.'); if (ok) { const g = addNpc(s, 'disciple', 'female', 11, 'quiet', false, makeName(s, 'female'), `disciple-${s.t}`, 'village'); g.layer = 0.5; g.growth = 0.6; g.opinion = 50; g.met = true; chronicle(s, `Took ${g.name} of my village as a disciple.`); } }
      coins(s, randInt(s, 20, 50)); back(s);
    } },
    { id: 'tribute', style: 'ruthless', text: 'Name your price', run: s => { s.flags.villageImmortal = true; coins(s, randInt(s, 80, 150)); s.char.karma += 1; say(s, 'They pay. They sell their seed grain to pay. You are an immortal now, the kind from the stories they tell to frighten children.'); back(s); } },
    { id: 'no', style: 'withdraw', text: 'Send them away', run: s => { say(s, 'They go. They do not come back. In a year they have a little shrine to someone else.'); back(s); } },
  ],
});

