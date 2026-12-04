// Every learnable fact (docs/KNOWLEDGE_AND_DISCOVERY.md §12.2). Static content only.
// Journal text is in the character's own voice and changes with the status.
export type KnowledgeTier = 0 | 1 | 2 | 3 | 4 | 5;
export type JournalSection = 'people' | 'places' | 'cultivation' | 'dangers' | 'mysteries' | 'items' | 'world';
export type Unlock =
  | { kind: 'ui_label'; target: string }
  | { kind: 'choice'; choiceTag: string }
  | { kind: 'recipe'; recipeId: string }
  | { kind: 'travel'; locationId: string }
  | { kind: 'price_insight'; itemId: string }
  | { kind: 'npc_insight'; npcId: string }
  | { kind: 'breakthrough_bonus'; realm: string; amount: number };

export interface KnowledgeDef {
  id: string;
  tier: KnowledgeTier;
  section: JournalSection;
  name?: string;                    // the real name, shown by displayName() once confirmed
  text: { rumor: string; believed: string; confirmed: string; false?: string };
  isTrue: boolean;
  unlocks?: Unlock[];
  requires?: string[];
  revealsTerms?: string[];
  experienceOnly?: boolean;
  mystery?: boolean;                // opens a "Things I Don't Understand" hook when first learned
}

const same = (t: string) => ({ rumor: t, believed: t, confirmed: t });

export const KNOWLEDGE: KnowledgeDef[] = [
  // ---------- places ----------
  { id: 'place.village', tier: 0, section: 'places', name: 'Ashen Reed Village', isTrue: true, revealsTerms: ['Ashen Reed Village'], unlocks: [{ kind: 'travel', locationId: 'village' }],
    text: same('Ashen Reed Village. Eighty households, a dike, the grey marsh. Where I was born.') },
  { id: 'place.qingli', tier: 0, section: 'places', name: 'Qingli County', isTrue: true, revealsTerms: ['Qingli County'], unlocks: [{ kind: 'travel', locationId: 'county' }],
    text: { rumor: 'Qingli County town. Two days on the road. People say it has a wall and a magistrate.', believed: 'Qingli County town, two days away. There is a market, a herb shop, a magistrate.', confirmed: 'Qingli County. I have walked its lanes. Everything there costs money, even water.' } },
  { id: 'place.riverfork', tier: 0, section: 'places', name: 'Riverfork City', isTrue: true, revealsTerms: ['Riverfork City'], unlocks: [{ kind: 'travel', locationId: 'riverfork' }],
    text: { rumor: 'Riverfork City, down the river. A real city, they say. More people than you can count.', believed: 'Riverfork City, a week downriver. Docks, warehouses, thieves.', confirmed: 'Riverfork City. I have slept in its alleys. Nobody there remembers a face for long.' } },
  { id: 'place.capital', tier: 0, section: 'places', name: 'Jiangyue', isTrue: true,
    text: { rumor: 'The capital, Jiangyue, where the emperor lives. Nobody I know has seen it.', believed: 'Jiangyue, the capital. Far to the east.', confirmed: 'Jiangyue. I have seen its walls.' } },
  { id: 'place.north', tier: 0, section: 'places', isTrue: true,
    text: { rumor: 'The mountains in the north. Nobody goes there. Nobody says why.', believed: 'The northern mountains. The immortals live there, people say.', confirmed: 'The northern mountains. I have been there.' } },
  { id: 'place.black_marsh', tier: 2, section: 'places', name: 'Black Marsh Market', isTrue: true,
    text: { rumor: '"Black Marsh Market." The disciples say it like a dirty word. Somewhere people like them buy and sell without a sect watching.', believed: 'Black Marsh Market: a town for those without a sect. Cheap goods. Bodies outside the gate.', confirmed: 'Black Marsh Market. I have been. I did not stay long.' } },

  // ---------- the world ----------
  { id: 'world.dynasty', tier: 0, section: 'world', name: 'Qianyu', isTrue: true, revealsTerms: ['Qianyu'],
    text: same('We live in the Qianyu Dynasty. The emperor is far away. The magistrate is close.') },
  { id: 'world.immortals', tier: 1, section: 'world', isTrue: true, mystery: true,
    text: { rumor: 'They say immortals live in the mountains, drink dew, fly on swords, and never die.', believed: 'Immortals are real. Too many people say the same thing.', confirmed: 'They are real. I have seen one with my own eyes. A man stood on the air.' } },
  { id: 'world.immortals_take', tier: 1, section: 'world', isTrue: true,
    text: { rumor: 'They say the immortals come down sometimes and take children away.', believed: 'The immortals take children. Families light lamps for them, not knowing whether to be proud or to grieve.', confirmed: 'They take children. They took me, or they took the ones beside me.' } },
  { id: 'world.cultivators', tier: 2, section: 'world', name: 'cultivator', isTrue: true, revealsTerms: ['cultivator', 'cultivation'], requires: ['world.immortals'],
    text: { rumor: 'They do not call themselves immortals. The word is "cultivators".', believed: 'Cultivators. That is their word. They are not immortal. They only live long.', confirmed: 'Cultivators. They are not immortal. I have seen one die.' } },
  { id: 'world.four_sects', tier: 2, section: 'world', isTrue: true,
    text: { rumor: '"Four Sects," the disciple said, as if everyone knew. Four sects own this whole country.', believed: 'Four sects divide the country between them: Cold Pine, Crimson Furnace, Hollow Bell, Black Silk.', confirmed: 'Four sects. I have stood inside one and seen how they hate the others.' } },
  { id: 'world.ancestor', tier: 2, section: 'world', isTrue: true,
    text: { rumor: 'They say the strongest immortal in the land is four hundred and eighty years old and dying, and cities are taxed to keep him breathing.', believed: 'An old one at the top of everything is dying. When he dies, they say, the sects will go to war.', confirmed: 'The old one is dead. I saw what came after.' } },
  { id: 'world.ancestor_dead', tier: 2, section: 'world', isTrue: true, requires: ['world.ancestor'],
    text: { rumor: 'Bells rang in the capital for nine days. They say the old one is dead.', believed: 'The old one is dead. Everyone is waiting to see who strikes first.', confirmed: 'The old one is dead. I have seen the sects at each other\'s throats.' } },
  { id: 'world.sunfall', tier: 2, section: 'world', name: 'Sunfall', isTrue: true,
    text: { rumor: 'There is a country called Sunfall beyond the western passes. They say it wants us.', believed: 'Sunfall is coming. Soldiers say it, refugees say it.', confirmed: 'Sunfall came. I saw it with my own eyes.' } },
  { id: 'world.nation_tiers', tier: 3, section: 'world', isTrue: true, requires: ['world.cultivators'],
    text: { rumor: 'I heard an elder say "Tier Nine" about our country, the way you would say "beggar".', believed: 'Countries are graded, like grain. Ours is at the bottom.', confirmed: 'I have seen what a higher country is. We are nothing.' } },
  { id: 'world.qi_thinning', tier: 3, section: 'world', isTrue: true, requires: ['cult.qi'],
    text: { rumor: 'An old disciple says the air held more of the cold stuff when his master was young. Everyone says that about everything.', believed: 'The cold in the air is thinning, year by year. The old ones all say it.', confirmed: 'It is thinning. I can feel it.' } },

  { id: 'world.eye', tier: 3, section: 'mysteries', isTrue: true, mystery: true,
    text: { rumor: 'They say that somewhere, once in a lifetime, the sky goes red and rains warm, and nobody inside the rain comes out the same.', believed: 'The red rain is real. Where it falls the land goes grey and things are born that should not be.', confirmed: 'I have seen the red rain. Above it, the sky was an eye.' } },
  { id: 'place.sunfall', tier: 2, section: 'places', isTrue: true, requires: ['world.sunfall'],
    text: { rumor: 'Over the western passes: Sunfall, red brick and banners. Even the children march.', believed: 'Sunfall is a soldier nation. They train anyone who will fight for them, and send them first.', confirmed: 'I have walked in Sunfall under its low red sun.' } },
  { id: 'place.moling', tier: 2, section: 'places', name: 'Mo Ling', isTrue: true,
    text: { rumor: 'Beyond the Bone Wind Desert there is a country called Mo Ling, where the porters do not breathe.', believed: 'Mo Ling is ruled by a corpse sect. The dead work there. Anyone can learn, for a price.', confirmed: 'I have been to Mo Ling, and led a dead man through its streets.' } },
  { id: 'place.bone_wind', tier: 2, section: 'places', name: 'Bone Wind Desert', isTrue: true,
    text: { rumor: 'West and north, a desert where every grain of sand is bone.', believed: 'The Bone Wind Desert is an old battlefield. Things still walk there at night.', confirmed: 'I have crossed the Bone Wind Desert. It crunches like snow.' } },
  { id: 'sect.sunhall', tier: 2, section: 'places', name: 'Burning Sun Hall', isTrue: true,
    text: { rumor: 'Sunfall\'s soldier-cultivators call themselves the Burning Sun Hall. They train anyone who will fight.', believed: 'The Burning Sun Hall is an army that is also a sect. It sends its newest people first.', confirmed: 'I have worn the brand of the Burning Sun Hall.' } },
  { id: 'sect.corpsecourt', tier: 2, section: 'places', name: 'Corpse Court', isTrue: true,
    text: { rumor: 'Mo Ling is ruled by something called the Corpse Court. Devil cultivators, people say, and they do not deny it.', believed: 'The Corpse Court refines the dead into servants. They are cheerful about it, and they never lie.', confirmed: 'I have stood in the workshops of the Corpse Court.' } },
  { id: 'sect.hengcourt', tier: 3, section: 'places', name: 'Heng Sword Court', isTrue: true,
    text: { rumor: 'In Great Heng there is a sword sect whose outer disciples would be elders anywhere else.', believed: 'The Heng Sword Court takes people from lower nations only as servants. "Nines", they call us.', confirmed: 'I have lived in the Nines\' quarter of the Heng Sword Court.' } },
  { id: 'place.corpse_mountains', tier: 2, section: 'places', name: 'the Ten Thousand Corpse Mountains', isTrue: true,
    text: { rumor: 'Grave-robbers talk about hills made entirely of graves, where nobody goes twice.', believed: 'The Ten Thousand Corpse Mountains are real: the oldest graves in the country, and things in them that are not finished.', confirmed: 'I have walked the Ten Thousand Corpse Mountains, and come out.' } },
  { id: 'place.abyssal_sea', tier: 3, section: 'places', name: 'the Abyssal Sea', isTrue: true,
    text: { rumor: 'South of every nation, they say, the land stops, and there is a sea nobody owns.', believed: 'The Abyssal Sea: rogue isles, beasts, devil cultivators, and no law but strength.', confirmed: 'I have stood at the edge of the Abyssal Sea. It is the colour of a deep well.' } },
  { id: 'place.wuya', tier: 2, section: 'places', name: 'Wuya Harbour', isTrue: true,
    text: { rumor: 'The last town before the sea is called Wuya, for the crows.', believed: 'Wuya Harbour, on black rocks at the end of the south road. Ships go out from it. Fewer come back.', confirmed: 'I have been to Wuya Harbour. Crows on every roof.' } },
  { id: 'place.isles', tier: 3, section: 'places', name: 'the Rogue Isles', isTrue: true,
    text: { rumor: 'Out on the sea there are isles where whoever is strongest is the law.', believed: 'The Rogue Isles: hundreds of islands, owned by whoever can hold them. The Sea Lord of Black Reef holds nine.', confirmed: 'I have lived on the Rogue Isles.' } },
  { id: 'place.drowned_palace', tier: 3, section: 'places', name: 'the Drowned Palace', isTrue: true,
    text: { rumor: 'Sailors say a palace with its lamps lit rises out of the sea once in a hundred years.', believed: 'The Drowned Palace rises once in an age, open for a year. Everyone goes in. Not everyone comes out.', confirmed: 'I have walked the halls of the Drowned Palace.' } },
  { id: 'race.drowned', tier: 3, section: 'mysteries', name: 'the Drowned', isTrue: true, mystery: true,
    text: { rumor: 'Corpses walk up out of the southern sea at the new moon, sailors say.', believed: 'The Drowned: the dead of a sea kingdom the sky looked at, still walking out of the water, looking for their names.', confirmed: 'I have stood among the Drowned. They are not monsters. They are waiting.' } },
  { id: 'cult.nascent_soul', tier: 3, section: 'cultivation', name: 'Nascent Soul', isTrue: true, requires: ['cult.golden_core'], revealsTerms: ['Nascent Soul'],
    text: { rumor: 'They say that past the core there is a soul that can be born, and leave the body, and live on when the body dies.', believed: 'A Nascent Soul: you break the core you made and something is born from it, with your face. Few who try live.', confirmed: 'I broke the core, and something was born from it. I am looking out of its eyes.' } },
  { id: 'world.grading', tier: 3, section: 'world', name: 'the Grading Assembly', isTrue: true, requires: ['world.nation_tiers'],
    text: { rumor: 'They say a nation is graded by the strongest person in it, and nothing else.', believed: 'A nation is what its strongest person is. When the strongest dies, the nation can be taken.', confirmed: 'I have seen the Grading Assembly. Nations are weighed there like rice, one person at a time.' } },
  { id: 'world.planet_grades', tier: 4, section: 'world', isTrue: true, requires: ['world.nation_tiers'],
    text: { rumor: 'Someone said that even the whole land, the whole world we stand on, is graded. Grade Three, they said. By whom?', believed: 'Our world is graded the way nations are. Somewhere there are others.', confirmed: 'Our world is one of many, and not a good one.' } },
  { id: 'world.great_heng', tier: 3, section: 'world', name: 'Great Heng', isTrue: true, requires: ['world.nation_tiers'],
    text: { rumor: 'East of the passes there is a country called Great Heng that grades nations the way merchants grade rice.', believed: 'Great Heng is far above us. One of its servants could end this whole country.', confirmed: 'I saw Great Heng walk into our capital. Our sect heads knelt in the street.' } },
  { id: 'event.recruitment', tier: 1, section: 'world', isTrue: true,
    text: { rumor: 'They say the people from the mountain are coming to Qingli to look at the children again.', believed: 'The mountain people are coming to Qingli County to test the children. Soon.', confirmed: 'I have seen the test with my own eyes: the platform, the black stone, the children in rows.' } },
  { id: 'people.boxer', tier: 0, section: 'people', isTrue: true,
    text: { rumor: 'A travelling boxer called Iron Arm Gao teaches in the Qingli market for coin. He breaks bricks with his forearm.', believed: 'Iron Arm Gao teaches fighting in Qingli, if you can pay.', confirmed: 'Iron Arm Gao. I have trained under him. His forearm is real.' } },

  // ---------- the sects (each learned by going near them) ----------
  { id: 'sect.coldpine', tier: 1, section: 'places', name: 'Cold Pine Sect', isTrue: true, revealsTerms: ['Cold Pine Sect', 'Cold Pine'],
    text: { rumor: 'People talk about "the Cold Pine". Immortals on seven grey peaks to the north.', believed: 'The Cold Pine Sect. They are the ones who come to test the children.', confirmed: 'The Cold Pine Sect. Seven peaks, black pines, long stairs. I have stood at the gate.' } },
  { id: 'sect.crimson', tier: 1, section: 'places', name: 'Crimson Furnace Sect', isTrue: true, revealsTerms: ['Crimson Furnace Sect', 'Crimson Furnace'],
    text: { rumor: 'Somewhere there is a mountain of chimneys where the immortals make medicine. "Crimson Furnace", the pedlars call it.', believed: 'The Crimson Furnace Sect. Rich. They buy children who have something inside them.', confirmed: 'The Crimson Furnace. A hundred chimneys and a ledger for every breath.' } },
  { id: 'sect.hollowbell', tier: 1, section: 'places', name: 'Hollow Bell Temple', isTrue: true, revealsTerms: ['Hollow Bell Temple', 'Hollow Bell'],
    text: { rumor: 'Monks in grey from "Hollow Bell" walk the roads begging. They say they pray for the dead.', believed: 'Hollow Bell Temple. Monks who take orphans and the sick.', confirmed: 'Hollow Bell Temple. I have heard its bell from inside. It does not sound like other bells.' } },
  { id: 'sect.blacksilk', tier: 1, section: 'places', name: 'Black Silk Gate', isTrue: true, revealsTerms: ['Black Silk Gate', 'Black Silk'],
    text: { rumor: 'The Black Silk Trading House in Riverfork sells silk, tea and medicine. They take apprentices.', believed: 'Black Silk. Merchants with too much money and very quiet servants.', confirmed: 'The Black Silk Gate. I have seen the cellar.' } },
  { id: 'sect.blacksilk_merchants', tier: 1, section: 'world', isTrue: false,
    text: { rumor: 'The Black Silk people are only merchants. Rich, careful merchants.', believed: 'Black Silk is a merchant house, nothing more.', confirmed: 'Black Silk is a merchant house.', false: 'Black Silk are only merchants. I believed that once.' } },
  { id: 'sect.blacksilk_devils', tier: 3, section: 'dangers', isTrue: true, requires: ['sect.blacksilk'],
    text: { rumor: 'A drunk at the docks swore the Black Silk people poison those who owe them. Then he stopped talking and left.', believed: 'Black Silk kills for money and calls it trade.', confirmed: 'Black Silk is no merchant house. I have carried their gifts. I have seen who died of them.' } },
  { id: 'sect.hollowbell_souls', tier: 3, section: 'dangers', isTrue: true, requires: ['sect.hollowbell'],
    text: { rumor: 'A novice whispered that the criminals brought to the lower hall are never buried.', believed: 'Something happens to the evil ones they "release". The bell rings wrong afterwards.', confirmed: 'They do not release the souls. They keep them. I have seen it.' } },
  { id: 'sect.firewood', tier: 2, section: 'dangers', isTrue: true, requires: ['sect.coldpine'],
    text: { rumor: '"Firewood for the furnace," the elder said about us. Nobody will explain it.', believed: 'The weak-rooted servants are given new pills to test. Some do not wake.', confirmed: 'Firewood. I know what it means now. I have swallowed it.' } },
  { id: 'sect.crimson_debt', tier: 2, section: 'dangers', isTrue: true, requires: ['sect.crimson'],
    text: { rumor: 'They say the Crimson Furnace never gives anything. They lend.', believed: 'Every pill, every meal, every night under their roof is written in a ledger with my name.', confirmed: 'The debt only grows. I have watched them sell an apprentice who could not pay.' } },

  // ---------- cultivation ----------
  { id: 'cult.root', tier: 1, section: 'cultivation', name: 'spiritual root', isTrue: true, revealsTerms: ['spiritual root'],
    text: { rumor: 'They test children with a stone. They are looking for something inside us. They call it a "root".', believed: 'There is something inside some people that the immortals want. A "root". The stone shows it.', confirmed: 'A spiritual root. I have watched the stone light up for some and stay dark for others.' } },
  { id: 'cult.my_root', tier: 1, section: 'cultivation', isTrue: true, experienceOnly: true, requires: ['cult.root'],
    text: same('I put my hand on the stone. I know what it showed.') },
  { id: 'cult.root_grades', tier: 2, section: 'cultivation', isTrue: true, requires: ['cult.root'], revealsTerms: ['pseudo root', 'heavenly root'],
    text: { rumor: '"Five elements is fodder. One element is heaven-sent." The disciples rank people by the colours in the stone.', believed: 'Roots have grades. The fewer the colours, the faster you climb. The more, the slower.', confirmed: 'Roots have grades, and the grade decides almost everything. I have seen it.' } },
  { id: 'cult.qi', tier: 2, section: 'cultivation', name: 'qi', isTrue: true, experienceOnly: true, revealsTerms: ['qi'],
    text: same('If I breathe the way the page says, something cold gathers below my navel. They call it qi.') },
  { id: 'cult.qi_refining', tier: 2, section: 'cultivation', name: 'Qi Refining', isTrue: true, requires: ['cult.qi'], revealsTerms: ['Qi Refining'], unlocks: [{ kind: 'ui_label', target: 'realm' }],
    text: { rumor: '"Layer three of Qi Refining, he\'s nothing." The first step has layers.', believed: 'The first step is called Qi Refining. It has many layers. Most people never climb many.', confirmed: 'Qi Refining. I broke a layer myself. It felt like a dam giving way.' } },
  { id: 'cult.foundation', tier: 2, section: 'cultivation', name: 'Foundation Establishment', isTrue: true, requires: ['cult.qi_refining'], revealsTerms: ['Foundation Establishment', 'Foundation'],
    text: { rumor: '"Foundation." The disciples bow lower to someone who has it. Above Qi Refining, they say.', believed: 'Foundation Establishment comes after Qi Refining. Those who reach it do not walk on the ground.', confirmed: 'Foundation Establishment. I have seen one walk on nothing, and every disciple on the peak kneel.' } },
  { id: 'cult.golden_core', tier: 3, section: 'cultivation', name: 'Golden Core', isTrue: true, requires: ['cult.foundation'],
    text: { rumor: 'Above Foundation, someone said, is a "core". Only the old one in the capital has one.', believed: 'There is something above Foundation. A golden core. It might as well be the moon.', confirmed: 'A Golden Core. I have felt one.' } },
  { id: 'cult.pill_poison', tier: 2, section: 'cultivation', isTrue: true, requires: ['cult.qi'], unlocks: [{ kind: 'ui_label', target: 'toxicity' }],
    text: { rumor: 'The old servants say pills leave something behind. "The furnace leaves ash in you."', believed: 'Pills help, then they poison. Too many and the body turns grey.', confirmed: 'Pills leave poison in the body. I can feel mine, heavy under the ribs.' } },
  { id: 'cult.bottleneck', tier: 2, section: 'cultivation', isTrue: true, experienceOnly: true, requires: ['cult.qi'],
    text: same('There are walls. You can fill yourself to bursting and the next layer will not come. Time alone does not break them.') },
  { id: 'cult.wall_insight', tier: 2, section: 'cultivation', isTrue: true, requires: ['cult.qi'],
    text: { rumor: 'Someone who has sat at a wall for years says it is not broken by sitting. Something has to shake you first.', believed: 'Walls do not break from sitting. They crack when something shakes you: a fight, a death, something understood.', confirmed: 'A wall cracks when something shakes me: a fight I barely lived through, a grave, a thing I finally understood. Then I can push.' } },
  { id: 'cult.breakthrough_failure', tier: 2, section: 'dangers', isTrue: true, requires: ['cult.qi'],
    text: { rumor: 'They say a push that fails can cripple you, or worse.', believed: 'Pushing against a wall too early tears things inside.', confirmed: 'I have pushed and failed. It cost me. It could have cost everything.' } },
  { id: 'cult.meridian_damage', tier: 2, section: 'cultivation', isTrue: true, experienceOnly: true,
    text: same('Something inside me tore when a push failed. One of the paths the cold walks along. It has never grown back. I breathe slower now, forever.') },
  { id: 'cult.heart_demon', tier: 3, section: 'mysteries', isTrue: true, experienceOnly: true, mystery: true,
    text: same('When I pushed against the wall, something was standing in front of it, wearing a face from my life. It knew things only I know.') },
  { id: 'cult.blood_burning', tier: 3, section: 'cultivation', isTrue: true, experienceOnly: true,
    text: same('In a fight you can stop guarding the cold and burn it all at once, through the blood. It makes you terrible for a little while. It costs years you never get back.') },
  { id: 'cult.life_fires', tier: 3, section: 'cultivation', isTrue: true, requires: ['cult.foundation'],
    text: { rumor: '"How many fires?" they ask about anyone who reaches Foundation. Most have one. Three is a genius.', believed: 'At Foundation you light fires inside yourself. The number is set once, forever. The higher you climbed first, the more catch.', confirmed: 'I lit my fires. I know how many. I will carry that number to my grave.' } },
  { id: 'cult.taint', tier: 3, section: 'cultivation', isTrue: true, experienceOnly: true, requires: ['cult.qi'],
    text: same('There is something grey in the qi of this world. Every year of breathing puts a little more of it into me, and it does not leave on its own. It is changing me.') },
  { id: 'cult.arts', tier: 2, section: 'cultivation', isTrue: true, requires: ['cult.qi'],
    text: { rumor: 'The disciples talk about "arts": ways of using the cold in a fight, written on slips, taught for a price.', believed: 'Arts are learned slowly, from a slip or a teacher. Each does one thing.', confirmed: 'I have mastered an art. It took months of failing before my body understood.' } },
  { id: 'cult.tribulation', tier: 3, section: 'cultivation', isTrue: true, experienceOnly: true,
    text: same('When the core forms, the sky comes. Wave after wave of lightning, and in it something that looks. The heavier what you have done, the more waves it sends.') },
  { id: 'cult.qr_peak', tier: 3, section: 'cultivation', isTrue: true, experienceOnly: true,
    text: same('Above the fifteenth layer there is no wall. There is a door, and something is needed to open it. A pill, people say. The one they all kill each other for.') },

  // ---------- items ----------
  { id: 'item.white_stone', tier: 1, section: 'mysteries', isTrue: true, mystery: true,
    text: same('The immortal held a small white stone as if it were warm. What was it?') },
  { id: 'item.spirit_stone', tier: 2, section: 'items', name: 'spirit stone', isTrue: true, revealsTerms: ['spirit stone', 'spirit stones'], unlocks: [{ kind: 'ui_label', target: 'stones' }],
    text: { rumor: 'The white stones are "spirit stones". Cultivators pay with them instead of silver.', believed: 'Spirit stones are their money. A single one is worth more than a farm, people say.', confirmed: 'Spirit stones. I have held one. It is warm, and the cold inside me drinks from it.' } },
  { id: 'item.old_herbs', tier: 1, section: 'items', isTrue: true,
    text: { rumor: 'They say an old root is worth more than a young one, the way old wine is.', believed: 'Herb age matters. A hundred-year root is not ten ten-year roots.', confirmed: 'Old roots are worth a great deal. I have seen a shopkeeper\'s face change.' } },
  { id: 'item.thousand_ginseng', tier: 0, section: 'items', isTrue: false,
    text: { rumor: 'A thousand-year ginseng can raise the dead. Everyone knows the story.', believed: 'There are thousand-year roots, somewhere.', confirmed: 'There are thousand-year roots.', false: 'Pedlars sell "thousand-year ginseng". It is a carrot and tea dye.' } },
  { id: 'item.vein_pill', tier: 2, section: 'items', name: 'Vein-Opening Pill', isTrue: true,
    text: { rumor: 'There is a pill "for the wall". Seniors save for years to buy one.', believed: 'A Vein-Opening Pill: swallowed before a push, it makes the push harder. It does not break the wall for you.', confirmed: 'Vein-Opening Pills. I have swallowed one before a push. It tastes like a struck match. It poisons, a little.' } },

  { id: 'item.foundation_pill', tier: 2, section: 'items', name: 'Foundation Pill', isTrue: true, requires: ['cult.qi'],
    text: { rumor: 'There is a pill without which nobody in the first step can even try for what comes after. People kill for one.', believed: 'The Foundation Pill. A sect gives a handful each generation. The rest are bought with blood.', confirmed: 'I have held a Foundation Pill. I know now why people kill for them.' } },
  { id: 'item.purge_pill', tier: 3, section: 'items', name: 'Ash-Washing Pill', isTrue: true,
    text: { rumor: 'A marsh pedlar swears by a white pill that "washes the ash out of your qi". Nobody knows what ash he means.', believed: 'Ash-Washing Pills scrub the grey out of the qi. They hurt.', confirmed: 'I have swallowed an Ash-Washing Pill. It took the grey and some of me with it.' } },
  { id: 'place.sunken_ruins', tier: 1, section: 'places', name: 'Sunken Ancestor Ruins', isTrue: true,
    text: { rumor: 'Every thirty years a valley floor opens and the young ones of every sect go down into it. Most do not come up.', believed: 'The Sunken Ancestor Ruins: old halls under a valley, open two months every thirty years, only for those below Foundation. Seven in ten die.', confirmed: 'I have been down into the Sunken Ancestor Ruins. I came back up.' } },

  // ---------- dangers ----------
  { id: 'danger.wolves', tier: 0, section: 'dangers', isTrue: true,
    text: { rumor: 'Wolves come down from the hills in the cold months.', believed: 'The north slope has wolves. Everyone knows someone who was bitten.', confirmed: 'I have met a wolf in the hills. I know how calm their eyes are.' } },
  { id: 'danger.cultivators', tier: 1, section: 'dangers', isTrue: true, requires: ['world.immortals'],
    text: { rumor: 'People say you must kneel when the immortals pass, or they kill you without looking.', believed: 'Do not stand in front of those who fly. Everyone says the same.', confirmed: 'They do not even look. I was in the way, and that was enough.' } },
  { id: 'danger.greed', tier: 1, section: 'dangers', isTrue: true,
    text: { rumor: 'Never show what you have. Even in the village they say it.', believed: 'Showing something valuable makes people follow you.', confirmed: 'Showing what you have makes people follow you home. I learned it the hard way.' }, unlocks: [{ kind: 'choice', choiceTag: 'hide_wealth' }] },
  { id: 'danger.pedlars', tier: 0, section: 'dangers', isTrue: true,
    text: { rumor: 'Pedlars lie. Everyone says it, and everyone buys from them.', believed: 'Pedlars lie.', confirmed: 'Pedlars lie. I paid to learn it.' } },
  { id: 'danger.poison', tier: 2, section: 'dangers', isTrue: true, experienceOnly: true,
    text: same('Some tea tastes faintly of almonds. Some does not, and is worse. My tongue has learned the difference.') },
  { id: 'danger.seniors', tier: 1, section: 'dangers', isTrue: true,
    text: { rumor: 'The servants whisper that seniors take what they want from juniors.', believed: 'Juniors pay. That is how the peak works.', confirmed: 'Seniors take. I have paid, and I know their faces.' } },
  { id: 'danger.realm_gap', tier: 2, section: 'dangers', isTrue: true,
    text: { rumor: 'They say a single layer is a fight, three layers is a beating, and a whole step above is just dying.', believed: 'Fighting someone far above you is not fighting.', confirmed: 'I have stood in front of someone far above me. It was not a fight. It was weather.' } },
  { id: 'danger.rogues', tier: 1, section: 'dangers', isTrue: true,
    text: { rumor: 'They say there are lone ones on the roads, with no mountain and no rules, who kill for whatever is in a sleeve.', believed: 'Lone ones on the roads kill for a sleeve. If one looks at you too long, leave.', confirmed: 'A man on the road looked at me a moment too long. I know now what that look means.' } },
  { id: 'danger.marsh_gate', tier: 2, section: 'dangers', isTrue: true, requires: ['place.black_marsh'],
    text: { rumor: 'They say the safest place in Black Marsh Market is inside the gate, and the most dangerous is ten steps outside it.', believed: 'In Black Marsh, they watch who buys what, and wait outside.', confirmed: 'I have seen what waits outside the Black Marsh gate.' } },
  { id: 'danger.deserters', tier: 2, section: 'dangers', isTrue: true,
    text: { rumor: 'They say servants who run from a sect are hunted down.', believed: 'Nobody leaves a sect without permission. Those who do are brought back, or not brought back.', confirmed: 'They hunt those who leave. I know. I left.' } },

  // ---------- mysteries ----------
  { id: 'mystery.sky_saying', tier: 0, section: 'mysteries', isTrue: true, mystery: true,
    text: same('"Don\'t look up too long. The sky looks back." The old people say it. Nobody can tell me why.') },
  { id: 'mystery.still_star', tier: 1, section: 'mysteries', isTrue: true, mystery: true,
    text: same('All the stars turn through the night except one, low in the north. It does not move. Why does a star not move?') },
  { id: 'mystery.kneeling_dead', tier: 1, section: 'mysteries', isTrue: true, mystery: true,
    text: same('I found a dried corpse kneeling, facing east. When I turned it, its face stayed turned east, as if its neck refused.') },
  { id: 'mystery.looked_back', tier: 1, section: 'mysteries', isTrue: true, mystery: true, experienceOnly: true,
    text: same('When the light crossed the sky, I did not kneel. For a moment I felt it look back at me, the way a man looks at an ant he has decided not to step on.') },
  { id: 'mystery.grey_stone', tier: 1, section: 'mysteries', isTrue: true, mystery: true,
    text: same('The dying beggar held a flat grey stone carved with half a character. Half of what?') },
];

export const KNOW: Record<string, KnowledgeDef> = Object.fromEntries(KNOWLEDGE.map(k => [k.id, k]));
export const SECTION_TITLE: Record<JournalSection, string> = {
  people: 'People I Know', places: "Places I've Heard Of", cultivation: 'Cultivation', dangers: 'Things That Can Kill Me',
  mysteries: "Things I Don't Understand", items: 'Things I Carry and Covet', world: 'The World, As I Understand It',
};
