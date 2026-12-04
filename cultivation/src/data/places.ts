// PLACES (update 031). Every place a life has been to, or only heard of: what the character knows about it, and
// nothing more. The knowledge entry is what they have learned; visits and the chronicle are what they lived there.
import type { GameState } from '../engine/state';

export interface PlaceInfo { know: string; img: string; land: string }
/** location id → the journal entry about it, its picture, and the country it belongs to. */
export const PLACES: Record<string, PlaceInfo> = {
  village: { know: 'place.village', img: 'village', land: 'Qianyu' },
  county: { know: 'place.qingli', img: 'county', land: 'Qianyu' },
  riverfork: { know: 'place.riverfork', img: 'riverfork', land: 'Qianyu' },
  capital: { know: 'place.capital', img: 'capital', land: 'Qianyu' },
  coldpine: { know: 'sect.coldpine', img: 'peaks', land: 'Qianyu' },
  crimson: { know: 'sect.crimson', img: 'crimson', land: 'Qianyu' },
  hollowbell: { know: 'sect.hollowbell', img: 'hollowbell', land: 'Qianyu' },
  blacksilk: { know: 'sect.blacksilk', img: 'blacksilk', land: 'Qianyu' },
  blackmarsh: { know: 'place.black_marsh', img: 'blackmarsh', land: 'Qianyu' },
  sunfall: { know: 'place.sunfall', img: 'sunfall', land: 'Sunfall' },
  sunhall: { know: 'sect.sunhall', img: 'suncamp', land: 'Sunfall' },
  moling: { know: 'place.moling', img: 'moling', land: 'Mo Ling' },
  corpsecourt: { know: 'sect.corpsecourt', img: 'corpsemaster', land: 'Mo Ling' },
  heng: { know: 'world.great_heng', img: 'heng-city', land: 'Great Heng' },
  hengcourt: { know: 'sect.hengcourt', img: 'hengcourt', land: 'Great Heng' },
  wuya: { know: 'place.wuya', img: 'wuya', land: 'the Abyssal Sea' },
  isles: { know: 'place.isles', img: 'isles', land: 'the Abyssal Sea' },
  jiulu: { know: 'world.central_land', img: 'jiulu', land: 'the Central Land' },
  luoyan: { know: 'world.luoyan', img: 'luoyan', land: 'the Central Land' },
  chiyuan: { know: 'world.chiyuan', img: 'chiyuan', land: 'the Central Land' },
  yunze: { know: 'world.yunze', img: 'yunze', land: 'the Central Land' },
  hanyue: { know: 'world.hanyue', img: 'hanyue', land: 'the Central Land' },
  xuanqiong: { know: 'world.xuanqiong', img: 'xuanqiong', land: 'the Central Land' },
  frost: { know: 'place.frost_wastes', img: 'frost', land: 'the far north' },
  thunder: { know: 'place.thunder_mountains', img: 'thunder', land: 'the far north' },
  tomb: { know: 'place.tomb_world', img: 'tombworld', land: 'nowhere on any map' },
};
export interface Visit { first: number; last: number; n: number }
const visits = (s: GameState) => (s.flags.visits ||= {}) as Record<string, Visit>;
/** Called after every action: where you are now goes into the record (a new stay when you have just arrived). */
export function markVisit(s: GameState, before: string) {
  if (!PLACES[s.location]) return;
  const v = visits(s)[s.location];
  if (!v) visits(s)[s.location] = { first: s.t, last: s.t, n: 1 };
  else { if (before !== s.location) v.n += 1; v.last = s.t; }
}
export const visitOf = (s: GameState, id: string): Visit | undefined => (s.flags.visits || {})[id];
