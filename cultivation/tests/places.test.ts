// Places (update 031): every place a life has been to or heard of, and only what the character knows of it.
import { describe, it, expect } from 'vitest';
import { newGame, act } from '../src/engine/game';
import { placesPanel } from '../src/ui/render';
import { visitOf } from '../src/data/places';
import { chronicle } from '../src/engine/state';
import { learnHere, withAction, statusOf } from '../src/engine/knowledge';

function life(seed = 1) {
  let s = newGame(seed);
  s = act(s, 'ok', 'Gu An'); s = act(s, 'female'); s = act(s, 'reed'); s = act(s, 'farmer'); s = act(s, 'mortal');
  return s;
}

describe('places', () => {
  it('where you live is recorded as you act; a new stay counts when you arrive', () => {
    const s = life(); expect(visitOf(s, 'village')).toBeTruthy();
    expect(placesPanel(s)).toContain('data-plsel="village"');
  });
  it('the card shows what you know, your days there, and the people you know there', () => {
    const s = life(); withAction('t', () => chronicle(s, 'Buried a dog under the willow.'));
    const html = placesPanel(s, 'village');
    expect(html).toContain('Ashen Reed Village'); expect(html).toContain('Buried a dog'); expect(html).toContain('data-psel-go=');
  });
  it('a place only heard of shows the rumour, never your days there, and no air before you know the word', () => {
    const s = life();
    withAction('t', () => learnHere(s, 'place.black_marsh', 'conversation')); expect(statusOf(s, 'place.black_marsh')).toBe('rumor');
    const html = placesPanel(s, 'blackmarsh');
    expect(html).toContain('only heard of it'); expect(html).toContain('only rumour'); expect(html).not.toContain('The air is');
  });
  it('a place you know nothing of is not listed at all', () => {
    const s = life(); expect(placesPanel(s)).not.toContain('data-plsel="xuanqiong"');
  });
  it('the country is not named before the word is known', () => {
    const s = life(); s.knowledge.knownTerms = s.knowledge.knownTerms.filter(t => t !== 'Qianyu');
    expect(placesPanel(s, 'village')).not.toContain('Qianyu');
  });
});
