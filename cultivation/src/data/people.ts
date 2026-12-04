// How the named people look and talk. Used by the AI narrator (docs/AI_NARRATOR.md §4: NPC dialogue gets
// personality, speech and memories, never secrets). Kept short and visible-only: nothing here is a secret.
export interface PersonVoice { look: string; voice: string }
export const PEOPLE: Record<string, PersonVoice> = {
  lu: { look: 'tired man who looks older than he is, grey disciple robe', voice: 'quiet, kind, says little, sometimes talks to himself about his wall' },
  fan: { look: 'plump old steward, thin moustache, soft hands, a ledger', voice: 'smooth and polite, every sentence a small transaction' },
  elder: { look: 'very old, thin, white beard, plain grey robe', voice: 'few words, cold, speaks as if to furniture' },
  guo: { look: 'young man with a burn scar across his chin', voice: 'mocking, short, enjoys other people\'s fear' },
  ding: { look: 'skinny servant boy with a pockmarked face', voice: 'fast whispering gossip, nervous jokes' },
  bao: { look: 'fat smiling man in crimson silk with a brass abacus', voice: 'warm and greedy, prices everything aloud' },
  yan: { look: 'severe woman with pinned hair and burned forearms', voice: 'one word where others use ten; "Again."' },
  tielan: { look: 'proud girl in a fine red robe, soot on her cheek', voice: 'sharp, competitive, never says thank you' },
  mao: { look: 'toothless old man with ink-black fingernails', voice: 'slow, dry, amused, always mentions the debt' },
  kong: { look: 'old sweeper monk missing two fingers', voice: 'gentle, hums, never explains' },
  wu: { look: 'serene nun with a shaved head and a small bronze bell', voice: 'soft, warm, unhurried, and never quite says what she means' },
  shu: { look: 'small silent novice in a robe too big for her', voice: 'does not speak; hums, or holds a sleeve' },
  gu: { look: 'elegant woman in black silk, pleasant smile, cold eyes', voice: 'pleasant, exact, talks about prices as if about weather' },
  nine: { look: 'gaunt old craftsman with silk threads on his fingers', voice: 'almost never speaks' },
  linque: { look: 'lean expressionless youth, thumb over the rim of his cup', voice: 'plain, flat, honest, no lies and no comfort' },
  boxer: { look: 'broad scarred travelling fighter with huge forearms', voice: 'blunt, few words, "Again."' },
  teacher: { look: 'thin bitter old schoolteacher with a wine gourd', voice: 'bitter, learned, quotes old books, drinks' },
  rival: { look: 'handsome boy in clan silk with a red jade pendant', voice: 'proud, amused, condescending' },
  flea: { look: 'small ragged street girl with quick eyes', voice: 'quick, wary, street words' },
};
