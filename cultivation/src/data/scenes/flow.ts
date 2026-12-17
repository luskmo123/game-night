// Where a life goes after an action that spends time. Kept apart from the scenes so any scene file can use it.
import { illnessCheck } from './illness';
import { knockCheck } from './knock';
import { companionFollows, mailDue } from './people';
import { bagCheck } from './bag';
import { noticeHome } from './home';
import { goto, HUB_EXTRAS, type ChoiceDef } from '../../engine/core';
import { pass } from '../../engine/time';
import { say } from '../../engine/state';
import { recapSince } from '../../engine/npclife';
import type { GameState } from '../../engine/state';
import { rollEvent } from '../../engine/events';
import { atWall } from '../../engine/cultivation';
import { disproveHere } from '../../engine/knowledge';
import { pendingPost, pendingDeath } from './aftermath';

/** Is the character standing where the Eye opened? (The hills count as home.) */
export const eyeHere = (s: GameState) => { const r = s.world.eye?.region; return !!r && (r === 'hills' ? ['village', 'county'].includes(s.location) : r === s.location); };

export const HUB: Record<string, string> = { village: 'village', county: 'village', riverfork: 'riverfork',
  coldpine: 'sect.coldpine', crimson: 'sect.crimson', hollowbell: 'sect.hollowbell', blacksilk: 'sect.blacksilk', blackmarsh: 'blackmarsh', capital: 'capital', sunfall: 'sunfall', moling: 'moling', heng: 'heng',
  wuya: 'wuya', isles: 'isles', jiulu: 'jiulu', luoyan: 'luoyan', chiyuan: 'chiyuan', yunze: 'yunze', hanyue: 'hanyue', xuanqiong: 'xuanqiong', frost: 'frost', thunder: 'thunder', tomb: 'tomb',
  sunhall: 'sect.sunhall', corpsecourt: 'sect.corpsecourt', hengcourt: 'sect.hengcourt',
  kuquan: 'kuquan', yinsha: 'yinsha', whitesea: 'whitesea', kuanglan: 'kuanglan' };   // the desert (update 052: these were missing, and sent you home)
export const home = (s: GameState) => goto(s, HUB[s.location] || 'village');

// ---------- letting time pass (update 055; the big button at the bottom of the screen) ----------
/** How long a wait can be, in months, and how it is said. The UI offers exactly these. */
export const WAITS: [number, string][] = [[3, 'a season'], [12, 'a year'], [120, 'ten years']];
/** Living on where you are, doing nothing in particular: no breathing, no work, no pay. Time is the only thing it gives,
 *  and the world uses it: people age, letters come, events find you. It stops at the first thing that happens. */
export const waitChoice: ChoiceDef = {
  id: 'time', style: 'withdraw', text: 'Let time pass',
  hint: 'Nothing gained. The world moves on, and stops you when something happens.',
  show: s => !s.dead && !s.combat,
  run: (s, input) => {
    const want = WAITS.some(([m]) => m === Number(input)) ? Number(input) : 3;
    const at = s.location, here = s.scene.id, t0 = s.t;
    let gone = 0, mark = s.log.length;
    const seen = new Set<string>();   // a line that comes back every quiet month (a place describing itself) is kept once
    for (; gone < want; gone++) {
      mark = s.log.length;
      pass(s, 1); if (s.dead) return;
      after(s, undefined, 0.1);   // about the chance one ordinary action would give, spread over the months
      if (s.dead || s.combat || s.location !== at || s.scene.id !== here) { gone++; break; }
      const fresh = s.log.slice(mark).filter(l => !seen.has(l.t)); fresh.forEach(l => seen.add(l.t));
      s.log.splice(mark, s.log.length - mark, ...fresh);
    }
    const said = gone >= 12 ? `${Math.floor(gone / 12) === 1 ? 'A year' : `${Math.floor(gone / 12)} years`}${gone % 12 ? ` and ${gone % 12} month${gone % 12 > 1 ? 's' : ''}` : ''}` : `${gone} month${gone > 1 ? 's' : ''}`;
    // what you saw happen to the people around you (update 055), said after the time and before whatever stopped it
    const witnessed = recapSince(s, t0).map(t => ({ k: 'narr' as const, t, a: s.actions }));
    if (gone < want) s.log.splice(mark, 0, { k: 'sys' as const, t: `${said} pass. Then something does not let you be.`, a: s.actions }, ...witnessed);
    else { say(s, `${said} pass. Nothing comes to the door that will not wait.`, 'sys'); s.log.push(...witnessed); }
  },
};
HUB_EXTRAS.isHub = s => s.scene.id === HUB[s.location];
HUB_EXTRAS.choices.push(waitChoice);

/** After an action that spends time: world things that reached you first, then maybe a situational event, else back to where you are. */
export function after(s: GameState, pool?: string, p = 0.3) {
  if (s.dead) return;
  noticeHome(s);
  if (s.flags.raidPending === 'present' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.raid'); return; }
  if (s.flags.raidPending === 'away' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.ashes'); return; }
  // you got your family out before the riders came (step 2d, a turn of the world): the news reaches you wherever you are
  if (s.flags.raidPending === 'spared') { delete s.flags.raidPending; goto(s, 'ev.raidSpared'); return; }
  // you warned them, and the year came and went with no riders
  if (s.flags.raidMissed) {
    const w = s.flags.raidMissed as { age: number; how: string }; delete s.flags.raidMissed;
    for (const id of (s.flags.raidAway || []) as string[]) { const n = s.npcs[id]; if (n?.alive && n.place === 'county') n.place = 'village'; }
    delete s.flags.raidAway;
    say(s, w.how === 'away' ? 'The year you dreaded comes and goes. No riders, no smoke. Your family goes home to the reeds and does not mention the rent again, quite loudly.' : 'The year you dreaded comes and goes. The watch on the dike sees herons, and once a drunk. The village head stops nodding to you.', 'sys');
    disproveHere(s, `event.raid_${w.age}`, 'observation');
  }
  // the Eye opened over where you are, or over home while you were away
  if (s.flags.eyePending === 'present') { delete s.flags.eyePending; goto(s, 'eye.rain'); return; }
  if (s.flags.eyePending === 'away' && eyeHere(s)) { delete s.flags.eyePending; goto(s, 'eye.after'); return; }
  // you are back where someone you knew lived: you find out they are gone, and who holds their post now
  // the Grading Assembly: you said you would stand for Qianyu, and the day has come
  if (s.flags.assemblyPending && !s.flags.qianyuFate && !s.combat) { goto(s, 'rv.assembly'); return; }
  // world catastrophes come first (above); then your own life:
  // home after years away: who waited, and who grew up without you
  if (s.flags.homecoming && !s.combat) { goto(s, 'fam.home'); return; }
  // a companion keeps up with you; letters on the road arrive
  companionFollows(s);
  if (!s.combat && mailDue(s)) return;
  // too much to carry (or the grey pouch finally opens)
  if (bagCheck(s)) return;
  // someone close to you is ill: here, or word comes from far away
  if (illnessCheck(s, p)) return;
  // the people you know, coming to your door with their own lives
  if (knockCheck(s, p)) return;
  // the soul you sold to the Corpse Court: the thread is tested now and then
  if (p > 0 && s.flags.soulPromised && s.flags.deserter === 'corpsecourt' && !s.sect && s.t - (s.flags.threadT || 0) >= 24 && rollEvent(s, 'thread', 0.2)) return;
  if (pendingPost(s)) { goto(s, 'news.post'); return; }
  if (pendingDeath(s)) { goto(s, 'news.death'); return; }
  // people who remember you: the rumour first, then the knock on the door, or the gift
  if (p > 0 && s.enemies?.some(e => !e.done) && rollEvent(s, 'fate', 0.12)) return;
  // standing at a wall, the world keeps showing you things (only if something else isn't happening)
  if (p > 0 && atWall(s) && rollEvent(s, 'insight', 0.22)) return;
  // the grey in the qi shows itself (WORLD_BIBLE §3.7)
  if (p > 0 && s.char.taint >= 25 && rollEvent(s, 'taint', 0.5)) return;
  if (p > 0 && rollEvent(s, 'fortune', 0.03)) return;
  // the long centuries (update 054): the world's own events at the height of a soul
  if (p > 0 && (s.char.soul || 0) >= 1 && rollEvent(s, 'high', 0.07)) return;   // luck (data/scenes/body.ts): rare, and it finds the ones the stone ignored
  if (rollEvent(s, pool || (s.location === 'county' ? 'village' : s.location), p)) return;
  home(s);
}
