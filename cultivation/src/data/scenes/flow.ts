// Where a life goes after an action that spends time. Kept apart from the scenes so any scene file can use it.
import { illnessCheck } from './illness';
import { knockCheck } from './knock';
import { companionFollows, mailDue } from './people';
import { bagCheck } from './bag';
import { noticeHome } from './home';
import { goto } from '../../engine/core';
import type { GameState } from '../../engine/state';
import { rollEvent } from '../../engine/events';
import { atWall } from '../../engine/cultivation';
import { pendingPost, pendingDeath } from './aftermath';

/** Is the character standing where the Eye opened? (The hills count as home.) */
export const eyeHere = (s: GameState) => { const r = s.world.eye?.region; return !!r && (r === 'hills' ? ['village', 'county'].includes(s.location) : r === s.location); };

export const HUB: Record<string, string> = { village: 'village', county: 'village', riverfork: 'riverfork',
  coldpine: 'sect.coldpine', crimson: 'sect.crimson', hollowbell: 'sect.hollowbell', blacksilk: 'sect.blacksilk', blackmarsh: 'blackmarsh', capital: 'capital', sunfall: 'sunfall', moling: 'moling', heng: 'heng',
  wuya: 'wuya', isles: 'isles', jiulu: 'jiulu', luoyan: 'luoyan', chiyuan: 'chiyuan', yunze: 'yunze', hanyue: 'hanyue', xuanqiong: 'xuanqiong', frost: 'frost', thunder: 'thunder', tomb: 'tomb',
  sunhall: 'sect.sunhall', corpsecourt: 'sect.corpsecourt', hengcourt: 'sect.hengcourt',
  kuquan: 'kuquan', yinsha: 'yinsha', whitesea: 'whitesea', kuanglan: 'kuanglan' };   // the desert (update 052: these were missing, and sent you home)
export const home = (s: GameState) => goto(s, HUB[s.location] || 'village');

/** After an action that spends time: world things that reached you first, then maybe a situational event, else back to where you are. */
export function after(s: GameState, pool?: string, p = 0.3) {
  if (s.dead) return;
  noticeHome(s);
  if (s.flags.raidPending === 'present' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.raid'); return; }
  if (s.flags.raidPending === 'away' && (s.location === 'village' || s.location === 'county')) { delete s.flags.raidPending; goto(s, 'ev.ashes'); return; }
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
