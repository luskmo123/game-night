// The atlas (update 036): every place in one table; the other tables are read from it.
import { describe, it, expect } from 'vitest';
import { ATLAS } from '../src/data/atlas';
import { KNOWLEDGE } from '../src/data/knowledge';
import { DENSITY } from '../src/engine/cultivation';
import { PLACE_NAMES } from '../src/engine/game';
import { REGION } from '../src/data/scenes/people';
import { PLACES } from '../src/data/places';

const files = new Set(Object.keys(import.meta.glob('../public/img/*.webp')).map(p => p.replace(/^.*\/(.+)\.webp$/, '$1')));

describe('the atlas', () => {
  it('every place has a planet, a region, a picture that exists, and a journal entry that exists', () => {
    const known = new Set(KNOWLEDGE.map(k => k.id));
    for (const [id, p] of Object.entries(ATLAS)) {
      expect(p.planet, id).toBeTruthy(); expect(p.plain, id).toBeTruthy(); expect(p.region, id).toBeTruthy(); expect(p.density, id).toBeGreaterThan(0);
      if (p.img) expect(files.has(p.img), `${id}: ${p.img}`).toBe(true);
      if (p.know) expect(known.has(p.know), `${id}: ${p.know}`).toBe(true);
    }
  });
  it('the old tables are read from it, unchanged', () => {
    expect(DENSITY.tomb).toBe(3); expect(DENSITY.village).toBe(0.25); expect(DENSITY.road).toBe(0.25);
    expect(PLACE_NAMES.capital).toBe('Jiangyue'); expect(REGION.xuanqiong).toBe('central'); expect(REGION.wuya).toBe('sea');
    expect(Object.keys(PLACES).length).toBe(Object.keys(ATLAS).length);
  });
});
