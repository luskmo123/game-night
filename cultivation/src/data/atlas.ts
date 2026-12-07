// THE ATLAS (update 036). Every place in one table: its name, the planet it is on, its region, how rich its air
// is, its picture, what the journal calls it, and how it treats the people who live there. Other files read
// from here, so a new place (or a new planet) is added in one place. Pure data: no imports, so any module can
// read it at load time without import cycles.

export type PlanetId = 'cangwu' | 'kuanglan';
export type Mark = 'deviation' | 'wound' | 'demon' | 'grey' | 'curse' | 'corpse';
export interface Place {
  name: string;          // its proper name (shown once known)
  plain: string;         // what it is called before the character knows its name ("the city downriver")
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
  village: P({ plain: 'the village', name: 'Ashen Reed Village', planet: 'cangwu', region: 'qianyu', density: 0.25, img: 'village', know: 'place.village', land: 'Qianyu', words: 'the village', settled: true }),
  county: P({ plain: 'the county town', name: 'Qingli County', planet: 'cangwu', region: 'qianyu', density: 0.2, img: 'county', know: 'place.qingli', land: 'Qianyu', words: 'Qingli County', settled: true }),
  riverfork: P({ plain: 'the city downriver', name: 'Riverfork City', planet: 'cangwu', region: 'qianyu', density: 0.15, img: 'riverfork', know: 'place.riverfork', land: 'Qianyu', words: 'Riverfork', settled: true }),
  capital: P({ plain: 'the capital', name: 'Jiangyue', planet: 'cangwu', region: 'qianyu', density: 0.12, img: 'capital', know: 'place.capital', land: 'Qianyu', words: 'the capital', settled: true }),
  blackmarsh: P({ plain: 'the market in the marsh', name: 'Black Marsh Market', planet: 'cangwu', region: 'qianyu', density: 0.35, img: 'blackmarsh', know: 'place.black_marsh', land: 'Qianyu', words: 'the Black Marsh', settled: true, mark: 'curse' }),
  coldpine: P({ plain: 'the seven grey peaks', name: 'Cold Pine Sect', planet: 'cangwu', region: 'qianyu', density: 1.0, img: 'peaks', know: 'sect.coldpine', land: 'Qianyu' }),
  crimson: P({ plain: 'the mountain of chimneys', name: 'Crimson Furnace Sect', planet: 'cangwu', region: 'qianyu', density: 0.9, img: 'crimson', know: 'sect.crimson', land: 'Qianyu' }),
  hollowbell: P({ plain: 'the temple in the mist', name: 'Hollow Bell Temple', planet: 'cangwu', region: 'qianyu', density: 0.8, img: 'hollowbell', know: 'sect.hollowbell', land: 'Qianyu' }),
  blacksilk: P({ plain: 'the trading house', name: 'Black Silk Gate', planet: 'cangwu', region: 'qianyu', density: 0.5, img: 'blacksilk', know: 'sect.blacksilk', land: 'Qianyu' }),
  // ---------- Cangwu · the neighbours ----------
  sunfall: P({ plain: 'the country over the passes', name: 'Sunfall', planet: 'cangwu', region: 'sunfall', density: 0.3, img: 'sunfall', know: 'place.sunfall', land: 'Sunfall' }),
  sunhall: P({ plain: 'the army camp', name: 'Burning Sun Hall', planet: 'cangwu', region: 'sunfall', density: 0.6, img: 'suncamp', know: 'sect.sunhall', land: 'Sunfall' }),
  moling: P({ plain: 'the black city', name: 'Mo Ling', planet: 'cangwu', region: 'moling', density: 0.45, img: 'moling', know: 'place.moling', land: 'Mo Ling', mark: 'corpse' }),
  corpsecourt: P({ plain: 'the court of the dead', name: 'Corpse Court', planet: 'cangwu', region: 'moling', density: 0.9, img: 'corpsemaster', know: 'sect.corpsecourt', land: 'Mo Ling', mark: 'corpse' }),
  heng: P({ plain: 'the country in the east', name: 'Great Heng', planet: 'cangwu', region: 'heng', density: 0.7, img: 'heng-city', know: 'world.great_heng', land: 'Great Heng', words: 'Great Heng', settled: true }),
  hengcourt: P({ plain: 'the sword court', name: 'Heng Sword Court', planet: 'cangwu', region: 'heng', density: 1.2, img: 'hengcourt', know: 'sect.hengcourt', land: 'Great Heng' }),
  // ---------- Cangwu · the Abyssal Sea ----------
  wuya: P({ plain: 'the harbour at the edge of the sea', name: 'Wuya Harbour', planet: 'cangwu', region: 'sea', density: 0.4, img: 'wuya', know: 'place.wuya', land: 'the Abyssal Sea', words: 'Wuya', settled: true }),
  isles: P({ plain: 'the islands out on the sea', name: 'the Rogue Isles', planet: 'cangwu', region: 'sea', density: 0.9, img: 'isles', know: 'place.isles', land: 'the Abyssal Sea', words: 'the isles', settled: true }),
  // ---------- Cangwu · the Central Land of graded nations ----------
  jiulu: P({ plain: 'the market where the roads meet', name: 'Jiulu', planet: 'cangwu', region: 'central', density: 0.8, img: 'jiulu', know: 'world.central_land', land: 'the Central Land', words: 'Jiulu', settled: true }),
  luoyan: P({ plain: 'the formation city', name: 'Luoyan', planet: 'cangwu', region: 'central', density: 1.1, img: 'luoyan', know: 'world.luoyan', land: 'the Central Land', words: 'Luoyan', settled: true }),
  chiyuan: P({ plain: 'the forge nation', name: 'Chiyuan', planet: 'cangwu', region: 'central', density: 1.2, img: 'chiyuan', know: 'world.chiyuan', land: 'the Central Land', words: 'Chiyuan', settled: true }),
  yunze: P({ plain: 'the land of sky-whales', name: 'Yunze', planet: 'cangwu', region: 'central', density: 1.4, img: 'yunze', know: 'world.yunze', land: 'the Central Land', words: 'Yunze', settled: true }),
  hanyue: P({ plain: 'the snow-moon nation', name: 'Hanyue', planet: 'cangwu', region: 'central', density: 1.6, img: 'hanyue', know: 'world.hanyue', land: 'the Central Land', words: 'Hanyue', settled: true }),
  xuanqiong: P({ plain: 'the city under the cloud', name: 'Xuanqiong', planet: 'cangwu', region: 'central', density: 2.5, img: 'xuanqiong', know: 'world.xuanqiong', land: 'the Central Land' }),
  // ---------- Cangwu · the Bone Wind Desert (update 037) ----------
  kuquan: P({ plain: 'the oasis in the bone desert', name: 'Kuquan', planet: 'cangwu', region: 'desert', density: 0.5, img: 'kuquan', know: 'place.kuquan', land: 'the Bone Wind Desert', words: 'Kuquan', settled: true }),
  yinsha: P({ plain: 'the fortress under the sand', name: 'the Shade-Sand Sect', planet: 'cangwu', region: 'desert', density: 0.9, img: 'yinsha', know: 'sect.yinsha', land: 'the Bone Wind Desert', mark: 'corpse' }),
  whitesea: P({ plain: 'the white sea of bone', name: 'the White Sea of Bone', planet: 'cangwu', region: 'desert', density: 2.2, img: 'whitesea', know: 'place.white_sea', land: 'the Bone Wind Desert', mark: 'grey' }),
  // ---------- Cangwu · the far places ----------
  frost: P({ plain: 'the white country', name: 'the Frost Wastes', planet: 'cangwu', region: 'wilds', density: 1.3, img: 'frost', know: 'place.frost_wastes', land: 'the far north', mark: 'grey' }),
  thunder: P({ plain: 'the mountains of storms', name: 'the Thundering Mountains', planet: 'cangwu', region: 'wilds', density: 1.5, img: 'thunder', know: 'place.thunder_mountains', land: 'the far north', mark: 'grey' }),
  // ---------- off the world (update 053): Kuanglan, a frontier world of the Azure Ember ----------
  kuanglan: P({ plain: 'the world on the other side of the gate', name: 'Kuanglan Waystation', planet: 'kuanglan', region: 'kuanglan', density: 1.4, img: 'planet-desert', know: 'place.kuanglan', land: 'Kuanglan, a frontier world of the Azure Ember', words: 'Kuanglan' }),
  tomb: P({ plain: 'the world of the dead', name: 'the Tomb-World', planet: 'cangwu', region: 'tomb', density: 3.0, img: 'tombworld', know: 'place.tomb_world', land: 'nowhere on any map', mark: 'grey' }),
};
/** Air between places (on the road). */
export const ROAD_DENSITY = 0.25;
