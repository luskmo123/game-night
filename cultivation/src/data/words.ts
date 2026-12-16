// WORDS (update 041). The words people use, and who would know them. You hear a word before you understand it;
// you can ask, pay, threaten, read, or see it for yourself. What you are told depends on who tells you:
// a farmer knows "immortals", a disciple knows "qi", only the old and the strong know "Golden Core".
// Depth: 0 everyone · 1 the edges of the cultivator world (servants, guards, merchants who sell to them, testers)
//        2 cultivators · 3 the strong (Foundation and up, elders, the Central Land) · 4 Golden Core and up · 5 Nascent Souls and old texts
import type { GameState } from '../engine/state';
import { ATLAS } from './atlas';

export type WordGroup = 'realms' | 'the body' | 'people' | 'things' | 'arts' | 'the world' | 'places';
export interface WordDef {
  word: string;               // as people say it (matched case-sensitively when it starts with a capital)
  also?: string[];            // other forms: plurals, short forms
  group: WordGroup;
  depth: number;
  means: string;              // the truth, in the character's own voice
  myth?: string;              // what people below its depth believe instead (mortals mostly)
  guess?: string;             // what you can work out from hearing it often enough
  region?: string[];          // only people from these regions know it (atlas regions)
  old?: boolean;              // an old word: the old know it below its depth
  secret?: boolean;           // those who know it do not say it to outsiders
  evident?: (s: GameState) => boolean;   // you have seen it for yourself (then you are sure)
}

const realmAt = (s: GameState, r: string) => ({ qi: 1, foundation: 2, core: 3 } as Record<string, number>)[s.char.realm] >= ({ qi: 1, foundation: 2, core: 3 } as Record<string, number>)[r];
const W = (word: string, group: WordGroup, depth: number, means: string, x: Partial<WordDef> = {}): WordDef => ({ word, group, depth, means, ...x });

export const WORDS: WordDef[] = [
  // ---------- realms and the climb ----------
  W('qi', 'realms', 1, 'The cold that moves inside you when you breathe the right way. Cultivators draw it out of the air and store it.', { myth: 'The breath of heaven. Only immortals have it, and they are born with it.', guess: 'Something cultivators have inside them, and want more of.', evident: s => s.char.realm !== 'mortal' }),
  W('cultivation', 'realms', 1, 'What cultivators call what they do: drawing qi in, year after year, to climb.', { also: ['cultivate', 'cultivating'], myth: 'The immortals\' magic.', guess: 'What cultivators spend their years on.', evident: s => s.char.realm !== 'mortal' }),
  W('Qi Refining', 'realms', 2, 'The first climb: drawing qi into the body layer by layer. Fifteen layers, and most people never finish.', { guess: 'A stage of the climb. The first one, I think.', evident: s => s.char.realm !== 'mortal' }),
  W('layer', 'realms', 2, 'One step of Qi Refining. Cultivators count themselves by it: "third layer", "ninth layer".', { also: ['layers'], guess: 'They count something in layers. Themselves.', evident: s => s.char.realm !== 'mortal' }),
  W('Foundation', 'realms', 2, 'Foundation Establishment: the qi turns to liquid and settles. They fly. They live two hundred years. In a small country one of them is a lord.', { also: ['Foundation Establishment'], myth: 'The palace where the immortals live.', guess: 'Something above the disciples. They say it with respect.', evident: s => realmAt(s, 'foundation') }),
  W('Golden Core', 'realms', 3, 'The liquid qi pressed into one core of gold. Five hundred years. Countries bow to a single one.', { also: ['Core'], myth: 'The golden pill of immortality the emperor is always searching for.', guess: 'Something far above Foundation. People lower their voices.', evident: s => realmAt(s, 'core') }),
  W('Nascent Soul', 'realms', 4, 'A small self born inside the core. It can leave the body. Kill the body and it flies away and lives.', { guess: 'Something past the Core. Nobody who says it has seen one.', evident: s => (s.char.soul || 0) >= 1 }),
  W('Soul Forging', 'realms', 5, 'The step after Nascent Soul, where the small self is beaten hard and bright. Not on this world.'),
  W('Soul Transformation', 'realms', 5, 'Further still: the soul changes what it is. People speak of it like weather on another world.'),
  W('Ascendant', 'realms', 5, 'The top of the first step. Those who reach it leave their world behind.'),
  W('breakthrough', 'realms', 2, 'Crossing from one step to the next. It can fail. It can cripple. It can kill.', { also: ['break through'], guess: 'A moment everyone fears and waits for.', evident: s => s.char.realm !== 'mortal' && (s.char.stage || 0) >= 2 }),
  W('bottleneck', 'realms', 2, 'A wall in the climb that qi alone will not push through. Some people sit before one for the rest of their lives.', { also: ['bottlenecks'], guess: 'Something that stops people. For years.' }),
  W('tribulation', 'realms', 3, 'Heaven\'s lightning, sent down on those who climb too high. It remembers what you did.', { also: ['tribulations', 'heavenly tribulation'], myth: 'Heaven punishing the wicked with thunder.', guess: 'Something that comes from the sky when they climb.', evident: s => realmAt(s, 'core') }),
  W('closed-door cultivation', 'realms', 2, 'Shutting yourself in for months or years to cultivate, and letting nobody in.', { also: ['seclusion', 'in seclusion'], guess: 'Shutting yourself away. They do it for years.' }),
  W('cultivation base', 'realms', 2, 'How far someone has climbed. Cultivators feel each other\'s. The careful hide their own.', { guess: 'Something they can feel about each other.' }),
  W('qi deviation', 'realms', 2, 'Qi running the wrong way. Madness, or a body that bursts.', { guess: 'Something that goes wrong inside a cultivator.' }),

  // ---------- the body ----------
  W('spiritual root', 'the body', 1, 'What lets a body hold qi. Most people have none. The rest have one to five elements, pure or muddy.', { also: ['spiritual roots'], myth: 'A mark the immortals see in a child\'s bones, that says they are fated.', guess: 'Something the testers look for in children.', evident: s => s.char.roots.kind !== 'none' && s.char.realm !== 'mortal' }),
  W('pseudo root', 'the body', 2, 'Four or five elements, all muddy. Slow, cheap, and what sects use as fodder.', { also: ['pseudo-root'], guess: 'A kind of root. Said with a curled lip.' }),
  W('heavenly root', 'the body', 2, 'One element, pure. Sects fight over a child who has one. Others hate them for it.', { guess: 'A kind of root. Said the way people say "gold".' }),
  W('mutated root', 'the body', 3, 'A root of thunder, wind or ice. Rarer than heavenly. Strange gifts and strange enemies.', { guess: 'A kind of root nobody quite understands.' }),
  W('dantian', 'the body', 2, 'The place below the navel where qi gathers. Cultivators speak of it as of a purse.', { guess: 'A place in the body. They touch their bellies when they say it.', evident: s => s.char.realm !== 'mortal' }),
  W('meridians', 'the body', 2, 'The paths qi runs along inside you. Break them and you never cultivate again.', { also: ['meridian'], myth: 'The lines the doctors needle.', guess: 'Something inside the body that can be broken.', evident: s => s.char.realm !== 'mortal' }),
  W('spiritual sense', 'the body', 3, 'The mind reaching out past the body. A strong one sees through walls and through your hiding.', { also: ['divine sense'], guess: 'They "feel" things. With something that is not the eyes.', evident: s => realmAt(s, 'foundation') }),
  W('dao heart', 'the body', 3, 'What holds a cultivator together when heaven, fear and regret press on them.', { guess: 'Something they say breaks before the body does.' }),
  W('heart demon', 'the body', 3, 'Regret, hatred or fear that grows inside a cultivator and waits for a breakthrough to strike.', { also: ['heart demons'], myth: 'A devil that lives in bad men.', guess: 'Something inside that waits for you.' }),
  W('lifespan', 'the body', 1, 'The years you are given. Cultivators count theirs the way merchants count coin, because each realm buys more.', { guess: 'Years. They talk about years as if they owned them.' }),
  W('orifice', 'the body', 3, 'One of the sealed hollows in a Foundation body. Each one opened is a little more room for power.', { also: ['orifices'] }),
  W('heavenly palace', 'the body', 4, 'A hall built inside a Golden Core. A core with more of them holds more.', { also: ['heavenly palaces'] }),
  W('dao infant', 'the body', 4, 'The small self a Nascent Soul grows. Some grow a spare, against the day the first is lost.', { also: ['dao infants'] }),
  W('karma', 'the body', 2, 'Cause and effect: what you did, following you. They say tribulation lightning knows its weight.', { myth: 'What the temple monks say about being reborn as a dog.', guess: 'A debt of some kind.' }),
  W('pill toxicity', 'the body', 2, 'What pills leave behind in you. Too much of it and the next breakthrough fails.', { also: ['toxicity'], guess: 'A price of the pills they eat.' }),

  // ---------- people and ranks ----------
  W('cultivator', 'people', 1, 'What the "immortals" call themselves. They are not immortal. They only live long.', { also: ['cultivators'], myth: 'Immortals who never die.', guess: 'What the immortals call themselves.' }),
  W('outer disciple', 'people', 1, 'The bottom of a sect: chores, scraps, and a slip to breathe by.', { also: ['outer disciples'], guess: 'The lowest of a sect\'s people.', evident: s => !!s.sect }),
  W('inner disciple', 'people', 2, 'A disciple the sect has decided is worth something. Better food, better air, worse jealousy.', { also: ['inner disciples'], guess: 'Above the outer disciples.' }),
  W('core disciple', 'people', 2, 'One of the few a sect means to keep. Someone will want to kill each of them.', { also: ['core disciples'], guess: 'High in a sect.' }),
  W('senior brother', 'people', 1, 'What disciples call those who joined before them, liked or not. Senior sister, junior brother, junior sister.', { also: ['senior sister', 'junior brother', 'junior sister'], guess: 'What sect people call each other.' }),
  W('sect master', 'people', 1, 'The one who rules a sect, though rarely the strongest in it.', { guess: 'The head of a sect.' }),
  W('ancestor', 'people', 2, 'The oldest and strongest of a sect or a country: the one whose life holds everything up.', { also: ['ancestors'], myth: 'The dead we burn incense to.', guess: 'Someone old and above everyone.' }),
  W('rogue cultivator', 'people', 2, 'A cultivator with no sect. Free, poor, and fair game.', { also: ['rogue cultivators'], guess: 'A cultivator who belongs to nobody.' }),
  W('devil cultivator', 'people', 2, 'Cultivators who climb on blood, souls or other people\'s cultivation. The righteous sects say so, anyway.', { also: ['devil cultivators', 'devil path'], myth: 'Demons wearing men\'s skin.', guess: 'Cultivators people spit after.' }),
  W('dao companion', 'people', 3, 'A cultivator\'s spouse, chosen for the climb as much as for love.', { also: ['dao companions'], guess: 'A cultivator\'s husband or wife.' }),
  W('alchemist', 'people', 2, 'A cultivator who makes pills. Rich, wanted, and kept like a prize horse.', { also: ['alchemists'], guess: 'Someone who makes pills.' }),
  W('artificer', 'people', 3, 'A cultivator who refines weapons and treasures.', { also: ['artificers'], guess: 'Someone who makes their weapons.' }),
  W('talisman master', 'people', 2, 'One who writes talismans. Poor ones sell them by the stack, good ones by the one.', { guess: 'Someone who makes the paper charms.' }),
  W('formation master', 'people', 3, 'One who lays formations. Sects pay anything for a good one, and never let them leave.', { also: ['formation masters'], guess: 'Someone who lays out flags and stones.' }),
  W('body cultivator', 'people', 3, 'A cultivator who tempers the flesh until it is harder than artifacts.', { also: ['body cultivators'], guess: 'A cultivator who fights with their body.' }),
  W('sword cultivator', 'people', 3, 'A cultivator who has given everything to the sword. They are poor and they are terrifying.', { also: ['sword cultivators'], guess: 'A cultivator of swords.' }),
  W('beast tamer', 'people', 2, 'A cultivator who raises spirit beasts and fights through them.', { also: ['beast tamers'], guess: 'Someone who keeps beasts.' }),
  W('puppeteer', 'people', 3, 'One who builds puppets that fight. Black Silk is full of them.', { also: ['puppeteers'], guess: 'Someone who makes things that move.' }),
  W('corpse refiner', 'people', 3, 'One who refines the dead into servants. The Corpse Court is theirs.', { also: ['corpse refiners', 'corpse cultivator'], guess: 'Someone who does something to the dead.' }),
  W('soul cultivator', 'people', 3, 'One who works on souls: theirs, or yours.', { also: ['soul cultivators'], guess: 'Someone who does something to souls.' }),

  // ---------- things ----------
  W('spirit stone', 'things', 1, 'Stones that hold qi. Cultivators breathe from them, and pay with them. Low, mid, high and top grade.', { also: ['spirit stones'], myth: 'Jewels the immortals eat.', guess: 'Something cultivators pay with.' }),   // holding them does not teach you their name
  W('storage pouch', 'things', 2, 'A small bag bigger inside than out. People are killed for them, and they are still warm when taken.', { also: ['storage pouches', 'storage bag'], myth: 'A bag that never fills, from a story.', guess: 'A bag. Something about it is not ordinary.' }),
  W('storage ring', 'things', 3, 'A ring that holds a room. Only the strong carry one in the open.', { also: ['storage rings'], guess: 'A ring that holds things.' }),
  W('jade slip', 'things', 2, 'A sliver of jade that holds writing put into it by the mind. Press it to your forehead and it reads itself to you.', { also: ['jade slips'], myth: 'A jade charm for luck.', guess: 'A piece of jade. They hold it to their heads.' }),
  W('talisman', 'things', 1, 'Paper with qi locked inside. Tear it and it does one thing: fire, a shield, a burst of speed.', { also: ['talismans'], myth: 'Paper charms against ghosts.', guess: 'A paper charm. A real one.', evident: s => Object.values(s.char.talismans || {}).some(v => v > 0) }),
  W('sound talisman', 'things', 2, 'A talisman that carries your voice to someone far away, once.', { also: ['sound-transmission talisman', 'sound talismans'], guess: 'A talisman for speaking.' }),
  W('Foundation Pill', 'things', 2, 'The pill that helps a body cross into Foundation. One per country per year, and people die over every one.', { also: ['Foundation Pills'], guess: 'A pill everyone wants.' }),
  W('spirit herb', 'things', 1, 'A herb with qi in it. Its years matter more than its size.', { also: ['spirit herbs'], myth: 'A herb that makes you live forever.', guess: 'A precious herb.' }),
  W('pill furnace', 'things', 2, 'The cauldron pills are made in. A good one is worth a small town.', { also: ['pill furnaces'], guess: 'Something alchemists cook in.' }),
  W('artifact', 'things', 2, 'A weapon or tool refined with qi: a cultivator\'s sword, a flying needle, a shield that sits on the air.', { also: ['artifacts'], guess: 'A cultivator\'s weapon.' }),
  W('magic treasure', 'things', 3, 'An artifact refined at Golden Core and bound to its owner. It grows as they grow.', { also: ['magic treasures'], guess: 'A weapon above an artifact.' }),
  W('ancient treasure', 'things', 3, 'A treasure from a lost age, stronger than anything made now.', { also: ['ancient treasures'], guess: 'An old weapon. Older than the sects.' }),
  W('spirit treasure', 'things', 4, 'A treasure with something like a mind. A country might own one.', { also: ['spirit treasures'] }),
  W('flying sword', 'things', 2, 'A sword that moves at a thought. Also a road through the sky.', { also: ['flying swords'], myth: 'The swords immortals ride in the stories.', guess: 'A sword that flies.' }),
  W('life lamp', 'things', 3, 'A lamp lit with a drop of someone\'s soul. While it burns, they live. When it goes out, everyone knows.', { also: ['life lamps', 'soul lamp'], guess: 'A lamp that means something about a life.' }),
  W('beast core', 'things', 2, 'The hard knot of qi in a strong beast. Pills are made from them, and hunters die for them.', { also: ['beast cores'], guess: 'Something hunters cut out of beasts.' }),
  W('spirit vein', 'things', 3, 'A river of qi under the ground. Sects are built on them, and wars are fought over them.', { also: ['spirit veins'], guess: 'Something under the ground that sects want.' }),
  W('Yellow grade', 'things', 2, 'The lowest grade of art worth owning. Then Profound, Earth and Heaven.', { guess: 'A grade of some kind.' }),
  W('Profound grade', 'things', 2, 'The second grade of arts. A small sect\'s treasures are Profound.', { guess: 'A grade. Above Yellow.' }),
  W('Earth grade', 'things', 3, 'The third grade. A big sect locks these away.', { guess: 'A grade. High.' }),
  W('Heaven grade', 'things', 4, 'The highest grade on this world. Whole sects die for one.', { guess: 'A grade. The highest, maybe.' }),

  // ---------- arts ----------
  W('manual', 'arts', 2, 'A cultivation method: the way of breathing you climb by. One at a time. Changing it costs years.', { also: ['cultivation method', 'cultivation methods'], guess: 'Something they breathe by.', evident: s => !!s.char.manual }),
  W('spell', 'arts', 2, 'Qi shaped into something outside the body: fire, water, wind, a blade of air.', { also: ['spells'], myth: 'Magic words.', guess: 'Something cultivators do with their hands that should not be possible.' }),
  W('formation', 'arts', 2, 'A pattern of flags, stones and lines that holds qi to a purpose: to guard, to hide, to trap, to kill.', { also: ['formations', 'array', 'arrays'], guess: 'Something laid out on the ground. Dangerous to walk into.' }),
  W('restriction', 'arts', 3, 'A small sealed formation on a door, a box, a body. Break it wrong and it breaks you.', { also: ['restrictions'], guess: 'Something that locks things.' }),
  W('escape art', 'arts', 2, 'An art for running. The careful learn one before anything else.', { also: ['escape arts'], guess: 'A way of running away.' }),
  W('concealment art', 'arts', 2, 'An art that hides your cultivation base, so others think you weaker than you are.', { also: ['concealment arts'], guess: 'A way of hiding something.' }),
  W('body tempering', 'arts', 2, 'Beating, burning and soaking the body until it is harder than iron.', { guess: 'Something to do with the body. It hurts.' }),
  W('secret art', 'arts', 3, 'An art that pays for power with blood, years or life.', { also: ['secret arts'], guess: 'Something with a price.' }),
  W('forbidden art', 'arts', 3, 'An art every sect bans and every sect keeps. Blood, souls, sacrifice.', { also: ['forbidden arts'], guess: 'Something banned.', secret: true }),
  W('self-detonation', 'arts', 3, 'Blowing up your own core or treasure to take your enemy with you.', { also: ['self-destruct', 'self-destruction'], guess: 'A last thing a cultivator can do.' }),
  W('divine ability', 'arts', 4, 'A power that comes with a realm or a bloodline, not from any slip.', { also: ['divine abilities'], guess: 'A power. Something about it is born, not learned.' }),
  W('Intent', 'arts', 4, 'Understanding so deep it becomes a force of its own. A sword Intent cuts before the sword moves.', { also: ['sword Intent'], guess: 'Something past skill.' }),
  W('Dao', 'arts', 3, 'The way things are. The strongest cultivators say they touch its laws.', { guess: 'Something they say like a prayer.' }),
  W('soul search', 'arts', 4, 'Reading someone\'s soul by force. If they live, they are never the same.', { also: ['soul searching', 'search your soul'], guess: 'Something done to the mind.', secret: true }),
  W('body seizing', 'arts', 4, 'An old soul taking a younger body for its own.', { also: ['seize a body', 'seized body'], guess: 'Something an old soul does to the young.', secret: true }),
  W('spirit beast', 'arts', 2, 'An animal with qi in it. Some grow cleverer than people.', { also: ['spirit beasts'], myth: 'A fox spirit from the stories.', guess: 'An animal that is more than an animal.' }),
  W('demon beast', 'arts', 2, 'A spirit beast grown old and strong. The strongest speak, and rule their own mountains.', { also: ['demon beasts'], myth: 'Monsters from the mountains.', guess: 'A dangerous beast.' }),

  // ---------- the world ----------
  W('secret realm', 'the world', 2, 'A place sealed off from the world that opens rarely. Treasure, and the graves of those who went in for it.', { also: ['secret realms'], guess: 'A place that opens and closes.' }),
  W('inheritance', 'the world', 3, 'What a dead cultivator leaves for whoever passes their test.', { also: ['inheritances'], guess: 'Something the dead leave.' }),
  W('Tier', 'the world', 2, 'The grade a cultivation nation is given, nine at the bottom to one at the top. Qianyu is Nine.', { also: ['Tier-Nine', 'Tier Nine', 'Tier-Four', 'Tier Four', 'Tier-One', 'Tier One'], guess: 'A rank countries are given. Ours is low.' }),
  W('planet', 'the world', 3, 'A world, one of many in the sky. Ours is called Cangwu, and it is small.', { also: ['planets'], guess: 'A word for a world. As if there were others.' }),
  W('Cangwu', 'the world', 3, 'The name of the world we stand on.'),
  W('righteous sects', 'the world', 2, 'What the big sects call themselves. They are not righteous. They are only big.', { also: ['righteous sect', 'righteous path'], guess: 'Sects that call themselves good.' }),
  W('Central Land', 'the world', 2, 'The middle of Cangwu, where the strong nations are. Qianyu is a corner of a corner.', { guess: 'A place in the middle of everything.' }),

  // ---------- local words: known only where they belong ----------
  W('the Drowned', 'places', 1, 'The sea people under the Abyssal Sea, who were people once.', { region: ['sea'], also: ['Drowned'], guess: 'Something in the sea. The sailors spit after it.' }),
  W('the Bone Mother', 'places', 1, 'What lives in the White Sea of Bone. The desert people do not say her name after dark.', { region: ['desert'], also: ['Bone Mother'], guess: 'Something in the desert they are afraid of.' }),
  W('sand-sleep', 'places', 1, 'What the desert does to people who stop walking at midday: they lie down and do not get up.', { region: ['desert'], guess: 'Something the desert does.' }),
  W('the Eye', 'places', 3, 'What opens over this world now and then. Things that should not be here come through.', { old: true, guess: 'Something in the sky. The old flinch at it.' }),
  W('grave robber', 'places', 1, 'Those who dig up cultivator tombs. Most of them end up in one.', { region: ['moling', 'qianyu'], also: ['grave robbers'], guess: 'Someone who steals from the dead.' }),
];

/** Every form of every word, for finding them in text. Longer forms first so "Foundation Pill" beats "Foundation". */
export const WORD_FORMS: { form: string; def: WordDef }[] = WORDS.flatMap(d => [d.word, ...(d.also || [])].map(form => ({ form, def: d }))).sort((a, b) => b.form.length - a.form.length);
export const WORD = Object.fromEntries(WORDS.map(d => [d.word, d])) as Record<string, WordDef>;

/** Whether people from this place would grow up knowing a regional word. */
export const regionOf = (place: string) => ATLAS[place]?.region || '';

/** What you overhear around a place (update 041): people saying the words, not explaining them. A line plays only if it
 *  holds a word you do not yet understand. Keys are atlas places; 'sect' is any Qianyu sect. */
export const OVERHEARD: Record<string, string[]> = {
  village: [
    'Old Liu, to the children at the well: "The tester came to Qingli when I was a boy. Felt every child\'s wrist for a spiritual root. Found one, a girl. They took her up the mountain. I never saw her again."',
    'A pedlar, packing up his cart: "The people on the mountain paid me in spirit stones once. Spirit stones! I tried to spend one at the market and they laughed me out of the street."',
    'A woman at the dike, laughing to her sister: "The Wang boy came back from the mountain a servant. Calls himself an outer disciple now, as if that were a rank."',
    'The pedlar, to anyone who will listen: "I bought a talisman off a wanderer once. Paid two strings of copper. It burned my thumb, and did nothing else."',
    'A man at the teahouse, to his friend: "My cousin sweeps floors for the people on the mountain. He says they sit for years and call it closed-door cultivation. Sitting! I could do that."',
  ],
  riverfork: [
    'A docker, setting down a sack: "I saw one go over the river last spring. Standing on a flying sword. He didn\'t even look down at us."',
    'A man in an alley, low, to another: "A rogue cultivator died right here last winter. Somebody had his storage pouch before he was cold. Wasn\'t me. I wish it was."',
    'A fortune-teller, calling from her table: "Your meridians are blocked, sir, I can see it from here. Three copper and I will tell you which ones."',
    'A guard, to the man beside him: "Puppeteers came through from the Gate. If you see one, don\'t look at their hands."',
  ],
  capital: [
    'A clerk in a doorway, to another: "The court pays the sects in grain and gets nothing back. Qianyu is Tier Nine, they tell me. Nine. Like a grade of rice."',
    'A servant from a great house, gossiping at a stall: "My old master bought a Foundation Pill for his grandson. Sold three villages to pay for it. The boy died anyway."',
  ],
  blackmarsh: [
    'A stall-keeper, to a man fingering her wares: "Jade slips, copies of copies. Half of them will tear your meridians. The other half are blank. Buy one, I don\'t care which."',
    'A man outside the gate, to nobody: "Thirty years at the ninth layer and never a Foundation Pill. My brother walked into the marsh last night. He didn\'t take his shoes."',
    'A broker, low, to his partner: "Pill toxicity, that is what got him. I watched him eat them like beans."',
    'One of two men at a fire, laughing: "He says he has a beast core from the hills. Then why is he still alive? Nobody here would let him keep it."',
    'A woman, to the boy beside her: "Hide your cultivation base here. Always look weaker than you are. I mean it. Look at me."',
    'An old man, laughing at a sleeping stranger: "A rogue cultivator\'s whole life is in his storage pouch. That is why he sleeps on it."',
  ],
  sect: [
    'A boy on the steps, to his friend: "Senior brother hit a bottleneck at the sixth layer. Three years now. We outer disciples bring him his rice and he does not look up."',
    'A disciple, hoarse: "Push too hard and it is qi deviation. I saw it happen to a boy in my hall. His eyes bled."',
    'A woman drawing water, to another: "They say a Golden Core ancestor sleeps under the peak. Nobody I know has seen him in sixty years."',
    'The drill teacher, to a boy across the yard: "Your dantian is a cup, boy. Stop pouring water on the floor."',
    'Two young men in fine robes, passing without looking at you: "The inner disciples know. There is a spirit vein under the fourth peak. That is why every sect wants this mountain."',
    'Two disciples arguing on the stairs, one, then the other: "He tried for Foundation and the tribulation took him." "Fool. Foundation has no tribulation. That comes at the Core."',
    'A servant, sweeping, not looking up: "My brother ate too many pills. Pill toxicity, the elders called it. They took it out with needles. I heard him scream all day."',
    'A disciple, to his friend: "Get a breakthrough wrong and you lose three layers. Or your life. Or your mind. My roommate lost the third one."',
  ],
  sunfall: [
    'A soldier, cleaning his spear: "There are three Foundation captains in this army. Any one of them could burn the city by himself. I have seen one do half of it."',
    'A recruit, limping past: "Body tempering, they call it. It is being beaten. Every morning. I asked for this."',
  ],
  moling: [
    'A boatman, to his son: "The corpse refiners pay for the drowned. Don\'t make that face. It is better than nothing."',
    'A noodle seller, wiping a bowl: "You knew Shu, the digger? He was a grave robber all his life. Found an ancient treasure in a cliff tomb, he told everyone. They found him a week later. In pieces."',
  ],
  heng: [
    'A merchant, spitting into the gutter: "Sword cultivators. They own nothing but the sword, and they will kill you for looking at it."',
    'A clerk, to you, not unkindly: "Great Heng is Tier Five. Whatever you do, do not tell them you are from a Tier Nine."',
    'A young man at a noodle stall, to his friends: "An inheritance opened in the hills last month. Forty went in. I heard six came out."',
  ],
  wuya: [
    'A sailor, mending a net: "The Drowned took the Ninth Lantern boat. They didn\'t even leave the oars. My cousin was on it."',
    'An old woman, selling shells: "Beast tamers come here to buy eggs from the deep. Most of what hatches eats them. I sell to them anyway."',
    'A ship\'s captain, to his crew: "Demon beast in the strait. Nobody sails till it moves. I don\'t care what the merchants pay."',
  ],
  kuquan: [
    'A camel driver, to a new boy: "Walk at night. Lie down at midday and the sand-sleep takes you. I have buried three who did not listen."',
    'An old woman, spitting for luck: "The Bone Mother walks the White Sea tonight. Stay inside. Don\'t open the door, whoever knocks."',
  ],
  central: [
    'A clerk, low, to the man beside him: "Nascent Soul elders from Xuanqiong came through this morning. The whole street went quiet for a mile. I held my breath."',
    'A scholar, as if it were nothing: "There are other planets, you know. Cangwu is a small one. My teacher showed me on a chart."',
    'A man at the next table, to his friends: "I saw it myself. His sword Intent cut the table before he drew."',
    'A woman, sharply, to a young man: "A dao companion is not a wife. It is a contract. Read it before you sign."',
    'A hawker, calling out: "Earth grade arts sold here! Heaven grade, never. Do not ask me, I do not have them."',
    'A guard, to a newcomer reaching for a sword on a table: "A magic treasure is bound to its owner\'s soul. Do not touch hers. I am telling you once."',
    'One of two young men passing, bitter: "A divine ability, he says. Born with it, in his blood. Some cultivators are born lucky. I have trained for twenty years."',
  ],
};
export const OVERHEARD_AT: Record<string, string> = { county: 'village', coldpine: 'sect', crimson: 'sect', hollowbell: 'sect', blacksilk: 'sect', sunhall: 'sunfall', corpsecourt: 'moling', hengcourt: 'heng', isles: 'wuya', yinsha: 'kuquan', jiulu: 'central', luoyan: 'central', chiyuan: 'central', yunze: 'central', hanyue: 'central', xuanqiong: 'central' };
