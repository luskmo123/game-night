// THE ATLAS (update 036). Every place in one table: its name, the planet it is on, its region, how rich its air
// is, its picture, what the journal calls it, and how it treats the people who live there. Other files read
// from here, so a new place (or a new planet) is added in one place. Pure data: no imports, so any module can
// read it at load time without import cycles.

export type PlanetId = 'cangwu';
export type Mark = 'deviation' | 'wound' | 'demon' | 'grey' | 'curse' | 'corpse';
export interface Place {
  name: string;          // its proper name (shown once known)
  planet: PlanetId;
  region: string;        // a country or a wild region; travel to people, letters and moving NPCs stay inside one
  density: number;       // qi in the air (village 0.25 … Tomb-World 3.0)
  img?: string;          // its picture
  know?: string;         // the journal entry about it (Places tab)
  land?: string;         // the country it belongs to, in words (shown only once that word is known)
  words?: string;        // how people say it in passing ("moved away, to the capital")
  settled?: boolean;     // ordinary people live here and may move between the settled places of one region
  mark?: Mark;           // what living here leaves in a cultivator (engine/time.ts)
}
const P = (p: Place) => p;
export const ATLAS: Record<string, Place> = {
  // ---------- Cangwu (Grade 3 planet) · Qianyu (Tier 9) ----------
  village: P({ name: 'Ashen Reed Village', planet: 'cangwu', region: 'qianyu', density: 0.25, img: 'village', know: 'place.village', land: 'Qianyu', words: 'the village', settled: true }),
  county: P({ name: 'Qingli County', planet: 'cangwu', region: 'qianyu', density: 0.2, img: 'county', know: 'place.qingli', land: 'Qianyu', words: 'Qingli County', settled: true }),
  riverfork: P({ name: 'Riverfork City', planet: 'cangwu', region: 'qianyu', density: 0.15, img: 'riverfork', know: 'place.riverfork', land: 'Qianyu', words: 'Riverfork', settled: true }),
  capital: P({ name: 'Jiangyue', planet: 'cangwu', region: 'qianyu', density: 0.12, img: 'capital', know: 'place.capital', land: 'Qianyu', words: 'the capital', settled: true }),
  blackmarsh: P({ name: 'Black Marsh Market', planet: 'cangwu', region: 'qianyu', density: 0.35, img: 'blackmarsh', know: 'place.black_marsh', land: 'Qianyu', words: 'the Black Marsh', settled: true, mark: 'curse' }),
  coldpine: P({ name: 'Cold Pine Sect', planet: 'cangwu', region: 'qianyu', density: 1.0, img: 'peaks', know: 'sect.coldpine', land: 'Qianyu' }),
  crimson: P({ name: 'Crimson Furnace Sect', planet: 'cangwu', region: 'qianyu', density: 0.9, img: 'crimson', know: 'sect.crimson', land: 'Qianyu' }),
  hollowbell: P({ name: 'Hollow Bell Temple', planet: 'cangwu', region: 'qianyu', density: 0.8, img: 'hollowbell', know: 'sect.hollowbell', land: 'Qianyu' }),
  blacksilk: P({ name: 'Black Silk Gate', planet: 'cangwu', region: 'qianyu', density: 0.5, img: 'blacksilk', know: 'sect.blacksilk', land: 'Qianyu' }),
  // ---------- Cangwu · the neighbours ----------
  sunfall: P({ name: 'Sunfall', planet: 'cangwu', region: 'sunfall', density: 0.3, img: 'sunfall', know: 'place.sunfall', land: 'Sunfall' }),
  sunhall: P({ name: 'Burning Sun Hall', planet: 'cangwu', region: 'sunfall', density: 0.6, img: 'suncamp', know: 'sect.sunhall', land: 'Sunfall' }),
  moling: P({ name: 'Mo Ling', planet: 'cangwu', region: 'moling', density: 0.45, img: 'moling', know: 'place.moling', land: 'Mo Ling', mark: 'corpse' }),
  corpsecourt: P({ name: 'Corpse Court', planet: 'cangwu', region: 'moling', density: 0.9, img: 'corpsemaster', know: 'sect.corpsecourt', land: 'Mo Ling', mark: 'corpse' }),
  heng: P({ name: 'Great Heng', planet: 'cangwu', region: 'heng', density: 0.7, img: 'heng-city', know: 'world.great_heng', land: 'Great Heng', words: 'Great Heng', settled: true }),
  hengcourt: P({ name: 'Heng Sword Court', planet: 'cangwu', region: 'heng', density: 1.2, img: 'hengcourt', know: 'sect.hengcourt', land: 'Great Heng' }),
  // ---------- Cangwu · the Abyssal Sea ----------
  wuya: P({ name: 'Wuya Harbour', planet: 'cangwu', region: 'sea', density: 0.4, img: 'wuya', know: 'place.wuya', land: 'the Abyssal Sea', words: 'Wuya', settled: true }),
  isles: P({ name: 'the Rogue Isles', planet: 'cangwu', region: 'sea', density: 0.9, img: 'isles', know: 'place.isles', land: 'the Abyssal Sea', words: 'the isles', settled: true }),
  // ---------- Cangwu · the Central Land of graded nations ----------
  jiulu: P({ name: 'Jiulu', planet: 'cangwu', region: 'central', density: 0.8, img: 'jiulu', know: 'world.central_land', land: 'the Central Land', words: 'Jiulu', settled: true }),
  luoyan: P({ name: 'Luoyan', planet: 'cangwu', region: 'central', density: 1.1, img: 'luoyan', know: 'world.luoyan', land: 'the Central Land', words: 'Luoyan', settled: true }),
  chiyuan: P({ name: 'Chiyuan', planet: 'cangwu', region: 'central', density: 1.2, img: 'chiyuan', know: 'world.chiyuan', land: 'the Central Land', words: 'Chiyuan', settled: true }),
  yunze: P({ name: 'Yunze', planet: 'cangwu', region: 'central', density: 1.4, img: 'yunze', know: 'world.yunze', land: 'the Central Land', words: 'Yunze', settled: true }),
  hanyue: P({ name: 'Hanyue', planet: 'cangwu', region: 'central', density: 1.6, img: 'hanyue', know: 'world.hanyue', land: 'the Central Land', words: 'Hanyue', settled: true }),
  xuanqiong: P({ name: 'Xuanqiong', planet: 'cangwu', region: 'central', density: 2.5, img: 'xuanqiong', know: 'world.xuanqiong', land: 'the Central Land' }),
  // ---------- Cangwu · the far places ----------
  frost: P({ name: 'the Frost Wastes', planet: 'cangwu', region: 'wilds', density: 1.3, img: 'frost', know: 'place.frost_wastes', land: 'the far north', mark: 'grey' }),
  thunder: P({ name: 'the Thundering Mountains', planet: 'cangwu', region: 'wilds', density: 1.5, img: 'thunder', know: 'place.thunder_mountains', land: 'the far north', mark: 'grey' }),
  tomb: P({ name: 'the Tomb-World', planet: 'cangwu', region: 'tomb', density: 3.0, img: 'tombworld', know: 'place.tomb_world', land: 'nowhere on any map', mark: 'grey' }),
};
/** Air between places (on the road). */
export const ROAD_DENSITY = 0.25;
