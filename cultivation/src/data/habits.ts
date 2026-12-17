// GREAT FOES AND THEIR HABITS (update 065; Regression step 4; REGRESSION.md §13). A few foes do not just swing: before
// each blow there is something to see (the tell), and one right answer: guard, step aside, or hit it while it is open.
// The first time, the tell is only a picture. Once you have seen what follows it, you know (knowledge habit.*), the
// tell says so, and the right choice is marked. A soul can carry a habit into the next life as a memory, and some
// habits are a turn of the world (engine/turns.ts): in some lives that wolf's leap is a feint, and the memory is wrong.
// Pure data. engine/combat.ts plays it; data/knowledge.ts makes the knowledge entries from it.
import type { TurnId } from '../engine/turns';

export type Answer = 'guard' | 'step' | 'strike';
/** What happens when an opening is not taken (instead of, or as well as, the blow). */
export type Effect = 'hold' | 'heal' | 'edge';
export interface Way { answer: Answer; hit: string; beaten: string; lesson: string; k: number; effect?: Effect; stuns?: true }   // stuns: answered right, it is caught off balance for a breath
export interface Move extends Way {
  id: string;
  name: string;            // what you call it once you know it
  tell: string;            // what you see before it comes
  /** In some lives (turn = 'other') the same tell means this instead. */
  alt?: Way & { turn: TurnId };
}
export interface Habits { foe: string; moves: Move[] }

export const ADVICE: Record<Answer, string> = { guard: 'Guard, and hold.', step: 'Step aside. A guard will not stop it.', strike: 'Hit it now, while it is open.' };

export const HABITS: Habits[] = [
  { foe: 'wolf', moves: [
    { id: 'leap', name: 'the leap', tell: 'It drops its shoulders low. Its back legs gather under it.', answer: 'step', k: 2.2,
      hit: 'It comes off the ground all at once, and the whole weight of it takes you down.', beaten: 'You step aside and it goes past you, all teeth and nothing to close them on.',
      lesson: 'When the grey wolf drops its shoulders, it is going to leap. Step aside; a guard only gives it something to knock down.',
      alt: { turn: 'habitWolf', answer: 'guard', k: 1.4, hit: 'It leaps short, lands, and has your leg before you understand.', beaten: 'It leaps short and goes for your legs, and your guard is already low. It gets a mouthful of basket.',
        lesson: 'The grey wolf\'s leap is a feint. It lands short and goes for the legs. Keep your guard low and stay where you are.' } },
    { id: 'circle', name: 'the circling', tell: 'It stops coming at you. It walks a slow circle, head low, watching your feet.', answer: 'guard', k: 1.6, effect: 'edge',
      hit: 'You turn to hit it and show it your bad side. It has found the side you favour, and it comes in on that side.', beaten: 'You turn with it, guard first, and give it nothing but your arms to look at. It comes in anyway, and gets only arm.',
      lesson: 'When the grey wolf circles, it is looking for the side you favour. Turn with it and keep your guard toward it; do not swing.' },
    { id: 'shake', name: 'the head-shake', tell: 'It backs off a step and shakes its head hard, as if there were a wasp in its ear.', answer: 'strike', k: 1,
      hit: 'It stops shaking, and its eyes are clear again, and it comes.', beaten: 'You go in while it is still shaking. It did not expect that from something on two legs.',
      lesson: 'When the grey wolf backs off and shakes its head, it cannot see you for a breath. Go in then.' },
  ] },
  { foe: 'hillRiders', moves: [
    { id: 'charge', name: 'the charge', tell: 'The rider at the front puts his heels in and lies down along his horse\'s neck.', answer: 'step', k: 2.1,
      hit: 'The horse goes through where you are standing, and so do you.', beaten: 'You throw yourself sideways into the reeds. The horse goes past close enough to smell.',
      lesson: 'When the front rider lies down along the horse\'s neck, he is going to ride straight through you. Get out of the line.' },
    { id: 'arrows', name: 'the arrows', tell: 'The ones at the back pull up. You hear bowstrings creak.', answer: 'guard', k: 1.3,
      hit: 'The arrows come down out of the sky, and one of them finds you.', beaten: 'You get something between you and the sky. The arrows stand in it, humming.',
      lesson: 'When the riders at the back pull up, the arrows are coming. Get under something and stay there.' },
    { id: 'turn', name: 'the turning', tell: 'They pull back together and wheel their horses, shouting to each other.', answer: 'strike', k: 1,
      hit: 'They come round again, together this time.', beaten: 'You go in while their horses are still turning, and one of them comes down out of the saddle.',
      lesson: 'When the riders wheel their horses, they are slow and in each other\'s way. That is the moment to go in.' },
  ] },
  { foe: 'rogue', moves: [
    { id: 'fingers', name: 'the finger blade', tell: 'He brings two fingers up to his lips, and they begin to shine.', answer: 'step', k: 1.6,
      hit: 'He flicks the two fingers, and something cuts you open from shoulder to hip.', beaten: 'You move before the fingers do. Something cold goes past your ear and cuts a branch behind you in half.',
      lesson: 'When the man in the grey robe lifts two shining fingers, a blade of cold comes off them in a straight line. Get out of the line.',
      alt: { turn: 'habitRogue', answer: 'guard', k: 1.5, hit: 'The fingers are for your eyes. The palm comes in underneath, into your chest.', beaten: 'The fingers are for your eyes, and you do not look at them. The palm that comes underneath meets your arms.',
        lesson: 'The grey-robed man\'s shining fingers are for show. The real blow is the palm that comes in underneath. Do not move; guard your chest.' } },
    { id: 'palm', name: 'the palm', tell: 'He lets his arms hang loose and walks at you, far too calmly.', answer: 'guard', k: 1.7,
      hit: 'His palm lands on your chest, and the cold inside you goes out like a lamp.', beaten: 'His palm lands on your crossed arms. It hurts all the way to the shoulder, but your chest is still yours.',
      lesson: 'When the man in the grey robe walks at you calmly, the palm is coming. Cross your arms in front of your heart.' },
    { id: 'breath', name: 'the drawing breath', tell: 'He stops, and takes a long breath through his nose. For a moment his face goes grey.', answer: 'strike', k: 0, effect: 'heal',
      hit: 'He breathes out, and stands straighter. Whatever you had taken from him, he has some of it back.', beaten: 'You hit him in the middle of the breath. It goes out of him in a rush, and he looks, for once, surprised.',
      lesson: 'When the man in the grey robe stops to draw a long breath, he is mending himself. Do not let him finish.' },
  ] },
  { foe: 'centipede', moves: [
    { id: 'coil', name: 'the coil', tell: 'The mist goes still. Somewhere in it, a great many legs stop moving at the same moment.', answer: 'step', k: 1.6, effect: 'hold',
      hit: 'It comes round you from every side at once and closes.', beaten: 'You jump before the ring closes. Legs, dozens of them, shut on the place you were.',
      lesson: 'When the mist goes still around the thing in the ravine, it is closing a ring around you. Jump out of it before it closes.' },
    { id: 'rear', name: 'the rearing', tell: 'The front of it rises out of the mist, higher than a man, and sways.', answer: 'strike', k: 1.8,
      hit: 'It comes down on you, jaws first.', beaten: 'Under the raised front of it the plates are thin and pale. You hit it there, and it screams like a kettle.',
      lesson: 'When the thing in the ravine rears up, its underside is soft. Hit it there before it comes down.' },
    { id: 'lash', name: 'the tail', tell: 'The mist on your left starts to move, faster and faster, like water going round a drain.', answer: 'guard', k: 1.6,
      hit: 'The tail comes out of the mist on your left, and the barbs on it go in.', beaten: 'You turn your guard to the left. The tail hits it like a flail, and the barbs catch in your sleeve instead of you.',
      lesson: 'When the mist on your left starts to turn, the tail of the thing in the ravine is coming from there. Guard on that side; you cannot outrun it.' },
  ] },
  { foe: 'ruinsGuardian', moves: [
    { id: 'fall', name: 'the falling sword', tell: 'It raises the bronze sword in both hands, slowly, the way a man lifts a hammer.', answer: 'step', k: 1.8,
      hit: 'The bronze sword comes down through your guard as if it were not there.', beaten: 'You are not there when the sword arrives. The floor of the hall cracks where you stood, and the sword is stuck in it.', stuns: true,
      lesson: 'When the bronze figure lifts its sword in both hands, no guard will hold it. Be somewhere else.' },
    { id: 'sweep', name: 'the sweep', tell: 'It turns its hips away from you, and the sword goes back low.', answer: 'guard', k: 1.3,
      hit: 'The sword comes round at knee height and takes your legs away.', beaten: 'You drop low and brace. The flat of the sword rings off your guard and you slide, but you stand.',
      lesson: 'When the bronze figure turns its hips away, the sword is coming round low. Brace low and take it.' },
    { id: 'wind', name: 'the winding', tell: 'It stops dead between blows. Somewhere inside it, something clicks, and clicks again.', answer: 'strike', k: 1,
      hit: 'The clicking stops, and it comes on faster than before.', beaten: 'You hit it while it winds itself. Something inside it jumps a tooth, and it stands crooked after.',
      lesson: 'When the bronze figure stops and clicks, it is winding itself. It cannot fight while it does. Hit it.',
      alt: { turn: 'habitGuardian', answer: 'guard', k: 1.6, hit: 'The click was the arm springing. The sword comes from nowhere.', beaten: 'The click was the arm springing, and your guard is already up. The sword rings off it.',
        lesson: 'The bronze figure\'s clicking is a spring being set, not a winding down. When it clicks, the sword is about to come from nowhere. Guard.' } },
  ] },
  { foe: 'goldTooth', moves: [
    { id: 'right', name: 'the right hand', tell: 'He grins so you can see the gold tooth, and his right shoulder goes back.', answer: 'step', k: 1.6,
      hit: 'The right hand arrives like a thrown brick.', beaten: 'You lean away and the right hand goes past your nose. The camp groans.',
      lesson: 'When the file-leader shows his gold tooth, the right hand is coming. Lean out of its way; blocking it hurts as much as taking it.' },
    { id: 'wave', name: 'the wave', tell: 'The camp shouts his name, and he turns to wave at them.', answer: 'guard', k: 1.4,
      hit: 'He is still waving when his elbow comes back without looking, into your face.', beaten: 'He waves, and his elbow comes back without looking. Your guard is there. The camp laughs at him for once.',
      lesson: 'When the file-leader turns to wave at the camp, it is a trick. The elbow comes back without looking. Guard your face.' },
    { id: 'grab', name: 'the bear hug', tell: 'He drops his hands and spreads his arms wide, like a man herding a goose.', answer: 'strike', k: 1.3, effect: 'hold',
      hit: 'His arms close around you and lift you off the ground.', beaten: 'His arms are wide and his middle is open. You put everything into it, and he sits down hard.',
      lesson: 'When the file-leader spreads his arms wide, his middle is open. Hit it before the arms close.' },
  ] },
];
export const HABIT: Record<string, Habits> = Object.fromEntries(HABITS.map(h => [h.foe, h]));
/** The knowledge entry for a habit (the usual way, or the other one). */
export const habitId = (foe: string, move: string, other = false) => `habit.${foe}.${move}${other ? '_other' : ''}`;
