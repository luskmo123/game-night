// THE LONG CENTURIES (update 054). A Nascent Soul lives a thousand years and a forged soul two thousand; the climb takes a
// fraction of that. These are the world's own events at that height, so the centuries are not empty: an immortal fragment
// that surfaces once a century; someone you once knew, grown into a power; a war between the great nations; your own
// blood, generations on; and the first time the Skywarden's servants show their faces to you (WORLD_BIBLE §1.1, §1.3, §1.4).
// "Immortal" here is the seal's word (§1.5): the Boundless Age's immortals were the peak of the seal, no more.
import { defineScene, check, stat, bump, hurt, die, addNpc, type ChoiceDef } from '../../engine/core';
import { say, chronicle, ageYears, type GameState, type Npc } from '../../engine/state';
import { pass } from '../../engine/time';
import { rand, pick, chance } from '../../engine/rng';
import { defineEvent } from '../../engine/events';
import { learnHere } from '../../engine/knowledge';
import { inSoul, addTaint } from '../../engine/cultivation';
import { startFight, defineFoe, playerPower } from '../../engine/combat';
import { qiLevel, regardOf } from '../../engine/standing';
import { ATLAS } from '../atlas';
import { stonesWord } from './foundation';
import { after } from './flow';

const poolOf = (s: GameState) => (s.sect ? `sect:${s.sect.id}` : s.location === 'county' ? 'village' : s.location);
const back = (s: GameState) => after(s, poolOf(s), 0);
const onCangwu = (s: GameState) => (ATLAS[s.location]?.planet ?? 'cangwu') === 'cangwu';
const high = (s: GameState) => inSoul(s);
const he = (n: Npc) => (n.sex === 'female' ? 'she' : 'he');
const him = (n: Npc) => (n.sex === 'female' ? 'her' : 'him');

// ---------- 1. the immortal fragment: one year, once a century ----------
defineEvent({ id: 'hiFragment', scene: 'hi.fragment', pool: 'high', weight: 5, cooldown: 1200, cond: s => high(s) && onCangwu(s) });
defineScene({
  id: 'hi.fragment',
  enter: s => {
    say(s, 'THE FRAGMENT', 'head');
    say(s, 'Over the Abyssal Sea, a piece of sky comes loose. Behind it there is another sky: clearer, richer, older, with no grey in it at all. A fragment of the Boundless Realm, the old ones say, the world of the immortals of the age before; it surfaces for a year every hundred, and every power on Cangwu that can fly is already flying toward it.');
    learnHere(s, 'world.fragments', 'experience');
  },
  choices: () => [
    { id: 'in', style: 'force', text: 'Go in, and stay the year', hint: 'Every soul on this world who can reach it will be in there with you.', run: s => {
      pass(s, 12); if (s.dead) return;
      const k = stat(s, 'comprehension') / 2 + stat(s, 'daoHeart') / 2 + qiLevel(s) - 20;
      if (check(s, k, 55)) {
        addTaint(s, -Math.min(s.char.taint, 30)); s.char.qi += 80000; s.char.stones += 800;
        say(s, 'A year in air with no grey in it. For the first time since you began, the qi you breathe does not fight you. You find a hall where an immortal of the Boundless Age sat down to die, and the jade he died holding is clean, and warm, and yours.', 'warm');
        chronicle(s, `Spent a year inside a fragment of the Boundless Realm at ${ageYears(s)}.`);
      } else if (chance(s, 0.12)) { die(s, 'Killed inside a fragment of the Boundless Realm', 'Someone stronger wanted the same hall. The fragment closes over what is left of you, and will carry it away for another hundred years.'); return; }
      else { if (hurt(s, Math.floor(s.char.maxHealth * 0.4), 'Killed inside a fragment of the Boundless Realm')) return; say(s, 'Three of them, from three nations, at the door of the same hall. You get out with your life and the shape of what you did not get.', 'death'); }
      back(s);
    } },
    { id: 'door', style: 'observe', text: 'Watch the door from outside, and see who comes out', run: s => {
      pass(s, 12); if (s.dead) return;
      say(s, 'A year of watching. Fewer come out than went in. One who comes out is carrying something wrapped in cloth, and you see three others turn, very quietly, to follow. You also see something you did not expect: at the edge of the fragment, the grey stops, as if the sky itself were not allowed in.');
      learnHere(s, 'world.fragments', 'observation'); back(s);
    } },
    { id: 'no', style: 'withdraw', text: 'Let the others kill each other over it', run: s => { say(s, 'You stay where you are. In a year it sinks again, and the news comes in: how many went in, how few came out.'); back(s); } },
  ],
});

// ---------- 2. someone you knew, grown into a power ----------
const grown = (s: GameState) => Object.values(s.npcs).filter(n => n.alive && n.met && (n.layer || 0) >= 1 && (n.layer || 0) < 36 && Math.abs(regardOf(s, n)) >= 20 && !(n as any).grownT);
defineEvent({ id: 'hiGrown', scene: 'hi.grown', pool: 'high', weight: 4, cooldown: 360, cond: s => high(s) && grown(s).length > 0 });
defineScene({
  id: 'hi.grown',
  enter: s => {
    const n = pick(s, grown(s)); s.scene.data = { id: n.id }; (n as any).grownT = s.t;
    n.layer = Math.max(n.layer || 0, 36 + Math.floor(rand(s) * 4)); n.lifespan = Math.max(n.lifespan, 1000);
    const love = regardOf(s, n) > 0;
    say(s, `Someone comes to see you who has no business being alive, let alone this strong. ${n.name}. You remember ${him(n)} as ${love ? 'someone who mattered' : 'someone you hurt, or who hurt you'}, a long time ago, far below. ${he(n)[0].toUpperCase()}${he(n).slice(1)} has a soul of ${his(n)} own now. Nobody gave it to ${him(n)}.`);
    say(s, love ? `"I kept up," ${n.name} says. "I always said I would."` : `"You did not think about me once," ${n.name} says, "in all these years. I thought about you every day."`);
  },
  choices: s => {
    const n = s.npcs[s.scene.data!.id], love = regardOf(s, n) > 0;
    return love ? [
      { id: 'walk', style: 'mercy', text: `Walk with ${n.name} for a season`, run: s => { const n = s.npcs[s.scene.data!.id]; pass(s, 3); if (s.dead) return; n.opinion = Math.min(100, n.opinion + 15); bump(s, 'daoHeart', 3); say(s, 'A season of talking as if no time had passed. A great deal of time has passed. Neither of you mentions it.', 'warm'); back(s); } },
      { id: 'cold', style: 'withdraw', text: 'Greet them as an ancestor greets anyone', run: s => { const n = s.npcs[s.scene.data!.id]; n.opinion -= 20; say(s, `${n.name} looks at you for a long moment, and bows, exactly as deep as is proper, and goes.`); back(s); } },
    ] : [
      { id: 'fight', style: 'force', text: 'Finish what was started', run: s => { const n = s.npcs[s.scene.data!.id]; const p = playerPower(s) * (0.85 + rand(s) * 0.3); startFight(s, 'grownFoe', { npcId: n.id, name: n.name, power: p, hp: Math.round(p * 0.45), speed: 400, layer: n.layer }); } },
      { id: 'sorry', style: 'mercy', text: 'Say the thing you should have said then', hint: 'Dao heart.', run: s => { const n = s.npcs[s.scene.data!.id];
        if (check(s, stat(s, 'daoHeart'), 60)) { n.opinion = 10; s.char.karma = Math.max(0, s.char.karma - 1); say(s, `You say it. ${n.name} listens to all of it, and then laughs, once, and it sounds like something breaking that needed to. "Three hundred years," ${he(n)} says. "For that."`, 'warm'); }
        else { say(s, `You say it. It comes out wrong, the way it always would have. ${n.name} leaves without a word, and you know you will see ${him(n)} again.`); }
        back(s); } },
    ];
  },
});
const his = (n: Npc) => (n.sex === 'female' ? 'her' : 'his');
defineFoe({
  id: 'grownFoe', name: 'them', kind: 'cultivator', power: 2000, hp: 900, speed: 400, layer: 38, lethal: true, human: true, talk: 'plead', fleesAt: 0.15,
  trick: 'Remind them of who they were', deathCause: 'Killed by someone from long ago',
  hits: ['Three hundred years of practice, all aimed at you.', 'They learned your old habits. You did not know you still had them.'],
  misses: ['For a moment they hesitate. Only a moment.', 'They are fighting a memory as much as you.'],
  end: (s, how) => { if (how === 'won' || how === 'killed') chronicle(s, 'Settled an old account, three centuries late.'); back(s); },
});

// ---------- 3. war between the great nations ----------
defineEvent({ id: 'hiWar', scene: 'hi.war', pool: 'high', weight: 3, cooldown: 2400, cond: s => high(s) && onCangwu(s) && !s.flags.greatWar });
defineScene({
  id: 'hi.war',
  enter: s => { s.flags.greatWar = s.t;
    say(s, 'THE WAR OF THE FIRST TIER', 'head');
    say(s, 'Hanyue\'s old clans refuse the title-holder\'s summons, for the first time in four thousand years. Xuanqiong\'s cloud moves north. Every nation below them chooses a side, or is chosen. Envoys from both come to you, because you are one of perhaps a dozen on this world who could change the outcome.'); },
  choices: () => [
    { id: 'xq', style: 'force', text: 'Stand with Xuanqiong', run: s => { pass(s, 24); if (s.dead) return; s.char.stones += 1500; s.char.karma += 1; if (hurt(s, Math.floor(s.char.maxHealth * 0.35), 'Killed in the War of the First Tier')) return; say(s, 'Two years. The snow palaces burn, which you did not know snow could do. Xuanqiong pays well, and remembers who stood with it.'); chronicle(s, 'Fought for Xuanqiong in the War of the First Tier.'); s.flags.warSide = 'xuanqiong'; back(s); } },
    { id: 'hy', style: 'force', text: 'Stand with Hanyue', run: s => { pass(s, 24); if (s.dead) return; if (hurt(s, Math.floor(s.char.maxHealth * 0.45), 'Killed in the War of the First Tier')) return; s.char.karma = Math.max(0, s.char.karma - 1); say(s, 'Two years in the cold, holding passes that should not have held. The old clans give you nothing but a place at their table, which in Hanyue is everything.'); chronicle(s, 'Fought for Hanyue in the War of the First Tier.'); s.flags.warSide = 'hanyue'; back(s); } },
    { id: 'peace', style: 'mercy', text: 'Go between them, and make them talk', hint: 'Dao heart, and how much both of them fear you.', run: s => { pass(s, 6); if (s.dead) return;
      if (check(s, stat(s, 'daoHeart') + qiLevel(s) - 20, 75)) { bump(s, 'daoHeart', 5); say(s, 'Half a year of standing between two old powers with your hands open. In the end they talk because neither wants to fight you first. Nobody thanks you. Nobody needs to.', 'warm'); chronicle(s, 'Stopped the War of the First Tier before it began.'); s.flags.warSide = 'peace'; }
      else { say(s, 'They listen politely, and go to war anyway. You were a sideshow.'); }
      back(s); } },
    { id: 'out', style: 'withdraw', text: 'Close your door until it is over', run: s => { pass(s, 24); if (s.dead) return; say(s, 'Two years. When you open the door, the map of the world has different lines on it, and nobody on either side has forgotten that you chose neither.'); back(s); } },
  ],
});

// ---------- 4. your blood, generations on ----------
const lineName = (s: GameState) => (s.char.name.split(' ')[0] || 'your family');
defineEvent({ id: 'hiBlood', scene: 'hi.blood', pool: 'high', weight: 3, cooldown: 900, cond: s => high(s) && onCangwu(s) && ageYears(s) >= 200 });
defineScene({
  id: 'hi.blood',
  enter: s => {
    const sex = rand(s) < 0.5 ? 'male' : 'female' as const;
    const n = addNpc(s, 'descendant', sex, 17, pick(s, ['stubborn', 'quiet', 'proud', 'honest']), false, `${lineName(s)} ${pick(s, ['An', 'Lin', 'Yu', 'Shu', 'Ping', 'Rui'])}`, `blood${s.t}`, s.location);
    n.met = true; s.scene.data = { id: n.id };
    say(s, `A young ${sex === 'male' ? 'man' : 'woman'} stands at your door with your family's name and, somewhere around the eyes, your face. Eight generations from ${s.char.birthplace || 'the old home'}, ${he(n)} says. The family keeps a tablet for you in the hall, among the dead; they burn incense to it, not knowing you are alive. ${he(n)[0].toUpperCase()}${he(n).slice(1)} walked here to ask if the stories were true.`);
  },
  choices: () => [
    { id: 'teach', style: 'mercy', text: 'Take them as a disciple', run: s => { const n = s.npcs[s.scene.data!.id]; n.role = 'disciple'; n.opinion = 70; n.layer = 1; chronicle(s, `Took ${n.name}, of my own blood, as a disciple.`); say(s, `${n.name} kneels so fast ${he(n)} hits the floor. You remember kneeling like that.`, 'warm'); back(s); } },
    { id: 'gift', style: 'bargain', text: s => `Send them home with ${stonesWord(s)} for the family (200)`, req: s => (s.char.stones < 200 ? 'Requires: 200' : null), run: s => { s.char.stones -= 200; const n = s.npcs[s.scene.data!.id]; n.opinion = 50; say(s, `${n.name} goes home rich. In a few years, you hear, the family has a new hall, and a new tablet in it, for you, and they still do not believe you are alive.`); back(s); } },
    { id: 'no', style: 'withdraw', text: 'Tell them the stories are only stories', run: s => { const n = s.npcs[s.scene.data!.id]; n.opinion = -5; say(s, `${n.name} nods, and goes. You watch until ${he(n)} is out of sight, and for some time after.`); bump(s, 'daoHeart', -2); back(s); } },
  ],
});

// ---------- 5. the first Warden's Hand (WORLD_BIBLE §1.1: they wear normal faces) ----------
const trusted = (s: GameState) => Object.values(s.npcs).filter(n => n.alive && n.met && !n.family && (n.layer || 0) >= 16 && regardOf(s, n) >= 30).sort((a, b) => (b.layer || 0) - (a.layer || 0));
defineEvent({ id: 'hiWarden', scene: 'hi.warden', pool: 'high', weight: 4, once: true, cond: s => high(s) && (s.char.soul || 0) >= 2 });
defineScene({
  id: 'hi.warden',
  enter: s => {
    const n = trusted(s)[0];
    s.scene.data = { id: n?.id || '' };
    const who = n ? `${n.name}, whom you have trusted for longer than most people live,` : 'An old cultivator you have met a dozen times over the years, always kind, always in the right place,';
    say(s, 'THE HAND', 'head');
    say(s, `${who} comes to you on a night with no moon and sits down without being asked. "You have felt it," ${n ? he(n) : 'he'} says. "The grey in the qi. The way the lightning looks at you. The way the strongest never quite get away." A pause. "It is not heaven. It is someone. It has a name, and it is hungry, and it is fair to those who serve it."`);
    say(s, `${n ? he(n)[0].toUpperCase() + he(n).slice(1) : 'He'} opens a hand. In the palm, under the skin, something moves that is not blood: a thread of grey light, faintly warm. "A piece of its authority," ${n ? he(n) : 'he'} says. "Take it, and the walls stop hurting. Refuse, and I will have to tell it you refused."`);
    learnHere(s, 'world.warden_hands', 'experience');
  },
  choices: () => [
    { id: 'refuse', style: 'force', text: 'Refuse', hint: 'They said they would have to tell it.', run: s => {
      const id = s.scene.data!.id, n = id ? s.npcs[id] : undefined; s.flags.wardenRefused = s.t;
      say(s, `"I am sorry," ${n ? n.name : 'the old man'} says, and means it, and attacks.`, 'death');
      const p = playerPower(s) * (1.05 + rand(s) * 0.25);
      startFight(s, 'wardenHand', { npcId: id || undefined, name: n?.name || 'the old man', power: p, hp: Math.round(p * 0.5), speed: 450, layer: qiLevel(s) + 2 });
    } },
    { id: 'accept', style: 'ruthless', text: 'Take it', hint: 'Power, and a master you will never see. It cannot be undone.', run: s => {
      s.flags.wardenHand = s.t; s.char.karma += 4; addTaint(s, 35); s.char.qi += 150000; bump(s, 'daoHeart', -8);
      say(s, 'It goes into your hand like a splinter and up your arm like cold water, and settles somewhere behind your eyes. For a moment you can see the world the way it is seen from above: every cultivator a small warm light, and some of the lights already have grey threads in them. Then it is only your own sight again. Your walls feel thinner. The sky feels closer, and pleased.', 'death');
      chronicle(s, `Took a thread of the Skywarden's authority at ${ageYears(s)}. Became a Warden's Hand.`); back(s);
    } },
    { id: 'think', style: 'deceive', text: 'Say you will think about it', run: s => {
      s.flags.wardenWatched = s.t; say(s, '"Think quickly," is all they say. After that you notice, now and then, a grey thread in someone\'s qi who is standing a little too near you. You are being watched. You are being asked a second time, without words.'); back(s);
    } },
  ],
});
defineFoe({
  id: 'wardenHand', name: 'the Hand', kind: 'cultivator', power: 3000, hp: 1500, speed: 450, layer: 46, lethal: true, human: true, fleesAt: 0.2,
  trick: 'Pull at the grey thread in their hand', deathCause: 'Killed by a Warden\'s Hand',
  hits: ['Their blow comes with the sky behind it.', 'Grey light where their hand was. You lose the feeling in your arm.'],
  misses: ['The thread in their hand flickers, as if someone far away had looked away.', 'They are slower than they should be. Someone you trust is still in there.'],
  end: (s, how) => { if (how === 'won' || how === 'killed' || how === 'foeFled') { say(s, 'When it is over, the grey thread leaves their hand like smoke and goes up, toward the sky, to report. Somewhere above you, something knows your name now.', 'death'); s.flags.skywardenKnows = s.t; chronicle(s, 'Fought a Warden\'s Hand. The sky knows my name now.'); } back(s); },
});

export const HIGH_ACTIONS: ChoiceDef[] = [];
