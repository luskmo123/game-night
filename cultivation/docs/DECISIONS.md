# DECISIONS.md — Withered Bones

Small design calls made while building, when the design docs didn't say (CLAUDE.md §0.7: pick the harsh option, write it down, keep going).
Newest at the bottom of each phase.

## Phase 1 — Skeleton

**Where it lives**
- The game lives in `cultivation/` (its own Vite + TypeScript + Vitest project). `npm run build` writes the finished game to `public/cultivation/`, which the Game Night server already serves at `/cultivation/`. The build output is committed, so the host needs no build step.
- No backend, no accounts. Saves stay in the browser.

**Saves**
- IndexedDB, with localStorage as the fallback. Some browsers never answer `indexedDB.open` (private modes, locked profiles), so after 1.5 s the game gives up on IndexedDB for the session and uses localStorage instead of hanging on a black screen.
- 10 slots. Autosave after every choice. Manual save (button or `S`). Export/import as a `.json` file.
- **Dao Seeker** keeps exactly one "moment before" (the state before the last choice). On death you may go back one step, not further.
- **Mortal's Path**: when you die, the slot becomes a read-only tomb and the life is added to the Graveyard.
- **Reincarnation** is shown but locked ("opens in a later chapter"), because it needs the world simulation from Phase 4.
- Every save has `schema` (now 1). `save/migrations.ts` upgrades old saves step by step; a save from a newer version is refused with a message instead of being broken.

**Time and age**
- One action = one month, unless the text says otherwise. "Live quietly for a year" (from age 15) skips 12 months, with no choice events during the skip.
- The player starts at **12**, so there are about two years of village life before the recruitment.
- The recruitment notice comes at **14 years 2 months** (World Bible §7.3 says year 14).
- Mortal lifespan is 60–68 years, plus or minus a little for constitution. The last 10% triggers a "twilight" line.
- NPCs age and can die any month: old age at their lifespan, or illness with a small monthly risk that rises with age. Family deaths are shown and written to the chronicle.
- The calendar starts at Year 4819 of the Withered Era (the player's birth year).

**Stats and roots**
- Hidden stats (Comprehension, Constitution, Dao Heart, Luck, Sense) are rolled at birth, around 50, plus or minus the background. The UI shows them only as words ("ordinary", "sharp"), never as numbers.
- Root odds at birth: none 28%, five-element 30%, four 22%, three 12%, dual 6%, heavenly 1.5%, mutated 0.5%. High luck shifts these slightly toward having a root. Roots are fixed at birth and only revealed at the test.
- All hidden checks use one formula: chance = 50% + (value − difficulty) / 80, clamped to 5–95%.

**Recruitment outcomes**
- No root: sent home. You can beg to become a **medicine servant** (pill tester, "most die within five years"). Grabbing the elder's sleeve works only with a very high Dao Heart, and otherwise breaks your arm.
- Four/five-element root: servant disciple. Three-element/dual: outer disciple (you can try to bargain for silver for your family).
- Heavenly/mutated: Cold Pine or the Crimson Furnace Sect (100 taels to your family). You can refuse both, and someone follows you home (a flag for later).
- Refusing the test, or being sent home, continues the **mortal path**: work, marry, have children, grow old and die. That's a complete life in Phase 1.
- Joining a sect ends at the sect gate with "the written road ends here, for now". The save keeps that moment, so Phase 2 can continue from it.

**Content rules**
- Names come from original pools. Wang, Han and the protagonists' names of the inspiring novels are deliberately left out.
- Seed clues planted in Phase 1: the "sky looks back" saying, the star that never moves, corpses facing east, a cultivator who looks back at you.
- Phase 1 has no Fated Objects. CLAUDE.md lists them in character creation, but the build phases put them in Phase 3, and the phases win.

**Pictures**
- Illustrations are generated **once**, offline, with Replicate (`npm run images`), and shipped as `.webp` files in `public/img/`. Nothing is generated while people play.
- The shared ink-wash style text lives in `tools/image-prompts.json`. The game works without any pictures; a missing picture simply doesn't show.

## Update 2 — No main story, knowledge earned by action, four sects

**No story progress anywhere**
- Removed the "end of the written road" scene. No chapter or act flags exist. The test in Qingli is a world event with its own date (`world.testT`, about 14 years 1–4 months after birth). It happens whether or not the player goes, and the "go to the test" choice only appears to someone who has heard about it (tea shed, family) and only in its month.
- A small yearly world simulation (`engine/world.ts`) moves the default timeline: the old one in the capital dies (about year 25 ± 3), the sects go to war, Sunfall crosses the passes (about 30 ± 4), Hollow Bell is destroyed (about 45 ± 5). Each date drifts per world. Raids on the village get likelier once there is war. The simulation never teaches anything; the player hears of events only by acting.

**Knowledge**
- Built `engine/knowledge.ts` exactly as specified in KNOWLEDGE §12. Two engine guards: every choice runs inside `withAction(actionId)`, and `time.pass` runs inside `asTick()`, where `learn()` throws. A unit test proves that 100 years of time adds nothing.
- "Independent" word sources are counted by speaker: the same gossip from the same person twice counts once.
- Tier 4+ needs two independent strong sources, at least one of them observation or experience (KNOWLEDGE §4: "2–3 independent confirmations").
- Terms only unlock on Confirmed, as the spec says. The narrator may still quote someone saying a word the character doesn't know yet; quoted speech is how the character first hears words. The render test strips quotes before checking.
- Plant "roots" are ordinary words; only "spiritual root" is a restricted term. Proper names are case-sensitive ("black silk" cloth is fine, "Black Silk" the house is not).
- The People tab lists NPCs the player has met (`npc.met`). Facts *about* people go in the knowledge store.
- At birth, what a child already knows is learned silently during the creation action (Journal only, no story lines), so the opening isn't flooded.
- The status panel shows only Name, Age, Health, Coins and Where. Later lines unlock through knowledge: white stones → "spirit stones", the stone's colours → the root's name, the cold inside → Qi Refining layers, pill poison, sect and merit. The lifespan is never shown to a mortal.

**Openings and lives**
- Each background has its own first scene, and three of them can change the whole direction of a life: the orphan can go with the monk (Hollow Bell) or down the river (Riverfork), the merchant child can go to the trading house (Black Silk), and the hunter's child can follow the light (the wounded stranger).
- Riverfork City is a second mortal home. Lives reach it by running away, deserting, the village burning, or choice.
- A torn page taken from the wounded stranger lets someone with a root cultivate alone, at half speed, in thin air.

**Sects (each in its own file, each with its own tone)**
- Cold Pine: servants, medicine servants and outer disciples; merit; extortion by seniors; "firewood" pill tests; Lu Heng's arc (gentle senior brother archetype).
- Crimson Furnace: everything is debt in taels with 20% interest every new year; alchemy skill; buyers inspect apprentices; debtors are sold to mines.
- Hollow Bell: no shouting, no beatings; soul harvesting in the lower hall; novices "called" and turned into bells; the temple burns if the world timeline reaches it.
- Black Silk: a merchant front; poison tasting builds resistance; deliveries that kill; "a finger or a friend" price; corpse puppets in the deep cellar.
- Desertion is always possible. A hidden check decides whether they catch you; if they don't, you're marked as a deserter.

**Cultivation (first slice)**
- Monthly gain = 10 × root speed × manual grade × element fit × place density × poison × injury × comprehension. Walls at layers 3, 6, 9 and 12 can't be broken by sitting alone (insight events come later), so for now every life stops at layer 3. Pills add qi and poison; poison fades by 0.5 a month.
- The realm name "Qi Refining" appears only after the character has heard it *and* broken a layer.

## Update 3: walls, breakthroughs and fights

**Walls**
- Sitting fills you to the walls at layers 3, 6, 9 and 12 and stops there. Breaking one takes a push (`engine/cultivation.ts: push`), and a push depends on "seams" (`char.cracks`, 0–4). Seams come from insight events (pool `insight`, rolled in `after()` only while at a wall, 22%), from surviving a real fight (enemy ≥ 0.9× your strength, or ending below 35% health), and from Hollow Bell's deep bell (2 seams, costs a memory).
- Push chance by seams: 6 / 28 / 50 / 68 / 80%. Then −6% per wall depth, ± root, Dao Heart, poison, torn meridians, injury, old age, density, +18% with a Vein-Opening Pill, ± heart demon. Clamped to 2–95%. Shown only as a feeling; rough odds when sense ≥ 70.
- Failure is weighted by depth, by having no seams, by poison and by torn meridians: lose qi, injury, a torn meridian (permanent −15% gain, −3 constitution), regress a layer, qi deviation (3–7 lost months), or death. Each failure also removes one seam.
- Heart demons appear at layer 6+ when the life has a regret (family died while away, a betrayal in the chronicle, karma ≥ 2, family left behind with low opinion). Each is met once per wall.
- Layer 15 is the end of Qi Refining for now (no Foundation yet).
- Pace: the qi curve was flattened to 60 × layer^1.2, and the base gain raised from 10 to 52, so a four-element root at a sect reaches layer 13 around 57 in an idealised simulation (CLAUDE.md §13 target: 45–60). The village is 0.25 density.
- At a wall, pill qi is wasted (there is nowhere for it to go); the poison still lands.

**Fights**
- `engine/combat.ts`, fight state in `s.combat` (JSON). Enemies are defined with `defineFoe` next to their events; `end(s, how)` routes the life onward.
- Strength scale: mortal 8 + 0.45 × martial (± constitution); Qi Refining 45 + 10 per layer. Damage = (4 + 0.15 × power) × (gap^1.3, clamped 0.08–8) × 0.75–1.25. Fleeing = 0.55 × (speed ratio)^1.2, +0.2 in round 1.
- Lethal enemies (beasts, killers) kill on a loss; others beat and rob you (health 1, months injured).
- Burning qi costs 2–5 years of lifespan for 1.7× strength.
- Fights are added to existing events (wolf, robbers after selling herbs, Guo Bing, the Misty Ravine) plus new ones (the road rogue, the practice ledge, the debt pit, a loose soul, the Black Silk bodyguard).

**Naming:** English names that read oddly were changed: "Old Lame Bo" → "Lame Bo", "Furnace Mistress Yan" → "Furnace Master Yan". New names stay plain English where it reads naturally (Vein-Opening Pill, Misty Ravine).

**Code layout:** `after()`, `home()` and `HUB` moved to `data/scenes/flow.ts` so scene files don't import each other in a circle. `village.ts` re-exports them.

**Test fix:** the "no unknown words inside sects" test built its regex from a template string with `\b`, which is a backspace character there, so it never matched. Fixed; it passes.

Schema 3: `char.cracks`, `char.meridians`, `char.pills`, `combat`.

## Update 4: Foundation, taint, arts, Black Marsh, the Sunken Ancestor Ruins

The references in `futureGame/ForCultivationTextbase/Reference/` (Er Gen structure) are now the rule for world and cultivation structure. The World Bible was rewritten to match, with every idea labelled built / adopted / option.

**Foundation**
- Needs a Foundation Pill and Qi Refining 13+. Chance = 0.35 + 0.12 per layer above 13, ± root, Dao Heart, poison/150, taint/150, torn meridians, injury, old age, density, heart demon (clamped 3–90%). Three months. The pill is consumed either way.
- Life fires = layer − 12 (13 → 1 … 15 → 3). +1 by luck (8%, +25% heavenly/mutated, +12% dual, +8% Dao Heart ≥ 70); −1 if poison > 40 or taint > 40. Clamped 1–5.
- Foundation stages need 3000 / 4500 / 6500 / 9000 qi. Gain × 1.6 × (1 + 0.18 per fire). Combat strength 230 + 30 per stage + 25 per fire. Lifespan 200 + 15 per fire.
- `layerOf()` returns 15 for anyone in Foundation, so Qi Refining code (walls, speed) treats them as past it.

**Taint** (`char.taint`, 0–100, never decays)
- Per month breathing: density × 0.035 (× 2.5 in Foundation). Breath pill +0.4, Vein-Opening +2, Foundation Pill +8, each spirit stone breathed +0.5, the ruins' grey pool +6–20, looking up at the sky +3.
- Effects: gain × (1 − taint/250, at most −40%); pushes −taint/200; Foundation −taint/150; > 40 puts out a fire.
- Events (pool `taint`, rolled in `after()` when taint ≥ 25): grey nails (learns `cult.taint`), eyes (NPC fear), night voices (≥ 65).
- Kept separate from pill poison: poison is the body's and fades; taint is the qi's and stays.

**Arts**: `char.scrolls` (owned) → practise (3 months × comprehension factor per success) → `char.arts`. Combat effects by kind: strike (× damage), guard (less damage), flee (+chance), sense (one head strike per fight), hide (fewer rogue and gate ambushes).

**Black Marsh Market**: location `blackmarsh` (density 0.35). Non-sect lives can live there; sect members get a one-month `bm.trip` without changing location, so a sect member's location stays the sect.

**Sunken Ancestor Ruins**: `world.ruinsT` (age 18–22 at birth, +360 months each opening) and `world.ruinsUntil` (open 2 months), driven by `worldMonth()`. A token is valid for the current opening only. A run lives in `flags.ru`; it is cleared on the way out (it can stay on a corpse). Fights started there pass `data` (`exit`, `altar`), which reaches `FoeDef.end(s, how, data)`.

**Fix:** two choices on the village screen shared the id `study` (Teacher Cen and practising an art), which made one of them unreachable. The art is now `practise`, and the random-lives tests now fail on duplicate choice ids.

Schema 4: `char.taint`, `char.fires`, `char.arts`, `char.scrolls`, `char.studying`, `world.ruinsT`, `world.ruinsUntil`.

## Update 5: AI narrator, part 1 (docs/AI_NARRATOR.md steps 1–3, plus parseIntent)

- **EventResult is built automatically** (`ai/context.ts: eventOf`) from the action's own template lines (`Line.a` now records the action number), the choice, and visible changes. No scene had to be rewritten. Character creation and fight rounds are not narrated.
- **Quoted words:** a forbidden term may appear only inside quotes, and only if the template quoted it too. This matches the game's rule that people may say words the character doesn't know yet.
- **Nothing new:** every number and every capitalised mid-sentence word in the AI text must already be in the facts (template, changes, choice, names, place, known terms).
- **The cache** is `GameState.textCache[actionNumber]`. It is cosmetic: the engine never reads it, and `applyText` touches nothing else. A test plays 250 actions with and without AI and compares the states (except the cache).
- **The key and settings** are stored under `ai:key`, `ai:settings` and `ai:usage` in the device store, never in GameState, so saves and exports can't carry the key.
- **Providers:** Anthropic Messages API (browser header allowed because the key is the player's own, system prompt marked cacheable), Gemini generateContent (key in the `x-goog-api-key` header), OpenAI-compatible chat completions (custom base URL, optional key), and a mock for tests. A 429 backs off for 60 s. Default timeout 8 s.
- **Cost** is estimated only for models with known prices (AI_NARRATOR.md §1 numbers, to be checked before release); other providers count tokens at $0.

Schema 5: `textCache`, `Line.a`.

## Update 6: pictures for places and people; AI narrator part 2

- **Pictures:** 10 places and 21 portraits, FLUX schnell, the same ink-wash style. Portraits use `portraitStyle` (`"kind": "portrait"` in image-prompts.json, aspect 3:4) and forbid modern haircuts and clothes. Designs are original; no named shows in the prompts.
- **Portraits** appear on the first meeting. `act()` compares `npc.met` before and after the choice and adds a `portrait` line for anyone in `data/portraits.ts`. This needs no per-scene code and catches every way of meeting someone. Randomly generated people (family, sweetheart, bully) have no portrait on purpose.
- **NPC voices:** `safeContext(…, voices)` adds `speakers` for named people mentioned in the template: look and voice from `data/people.ts`, opinion as words, and the last 3 memories of the player. Never `npc.knows`.
- **Chronicle:** `writeChronicle` runs once on the tomb screen, using `settings.chronicleModel` if set, with a 30 s timeout. It is checked by `validateChronicle` (forbidden terms as known at death, no new numbers or names) and stored as `textCache.chronicle` / `textCache.epitaph`. `bury()` updates the graveyard epitaph if it changed.
- **Free text:** `parseIntent` now also returns `alternatives` (all must be on screen). It acts at confidence ≥ 0.6; otherwise it highlights the closest choices.

## Update 7: the Eye, people who remember, Cold Pine peaks, the capital, Golden Core

- **The Eye:** `world.eye` (once per world, age 28–58, region weighted towards the home hills). `flags.eyePending` → `eye.rain` (present) or `eye.after` (on return). The hills pool gains grey herbs and a grey beast afterwards.
- **People who remember:** `GameState.enemies` (`engine/enemies.ts`). `FoeDef.avenger` names who comes for a killed foe. Robbing a cultivator makes a grudge; sparing one is a 50/50 grudge or debt. Their strength grows off-screen (`growth` layers per 10 years, capped at Foundation late). Pool `fate` is rolled at 12% in `after()`: `rv.warn` (≥3 years) always comes before `rv.come` (≥4 years, warned); gratitude gives `rv.gift`. Avengers don't spawn avengers, so chains end.
- **Peaks:** `sect.peak`, assigned by the `cp.peaks` event (asking works on a merit + luck check). Effects live in `PEAK_ACTIONS` plus small passives: Pill Peak is never shorted, Formation adds +0.05 to pushes and Foundation and gives one tribulation shield. Talismans are `char.talismans` (fire, shield, escape). Beasts are `char.beast` and attack each round alongside you.
- **Capital:** location `capital` (density 0.12). World event `greatHeng` (~60 ± 5). The `hum.stranger` event is once per life, in many pools, weight 0.6, layer ≥ 6, age ≥ 20.
- **Golden Core:** `canCondense` (Foundation peak) + `coreSite` (density ≥ 0.8, or a leased vein at Black Marsh). `condense()`: 60 months, success 0.45 + 0.08 per fire ± Dao Heart, taint, poison, meridians, old age. The tribulation has `3 + (fires ≥ 3) + (karma ≥ 4) + 2·(karma ≥ 8)` waves; each takes `maxHealth × (0.27 + 0.045·n + 0.04·karma) × 0.6–1.4`, × (1.1 − con/200) when endured, × 0.65 with stones, × 0.45 with a shield talisman, × 0.35 with the formation. Grade = fires × 1.5 ± Dao Heart − taint/30 − meridians + luck, clamped 1–9. Combat strength 600 + 40·grade + 60·stage.
- `layerOf()` returns 15 for anyone past Qi Refining.

Schema 6: `world.eye`, `enemies`, `sect.peak`, `char.talismans`, `char.beast`, `char.core`.

## Update 8: sect divisions

- `sect.peak` is now each sect's division: a Cold Pine peak, a Crimson hall (`crimsonHall()`, set from the debt at joining and again with the yearly interest: < 120 jade, < 250 iron, otherwise red), a Hollow Bell hall (`hb.halls` event after 6 months), or a Black Silk trade (`bs.trade` event after 6 months). Code is in `data/scenes/divisions.ts`.
- Recipes are in `flags.recipes` (`purge` from the Jade Hall at alchemy ≥ 30, `vein` found in the Red Hall ash).
- Talisman `bell` (kind `stun`): the enemy loses its next turn. Fake talismans from the market are counted in `flags.fakeTal[id]`; when you tear one, the chance it's a fake is fakes / (real + fakes).
- Eggs (`flags.beastEgg`, `flags.eggDud`) and feeding moved from the Beast Peak to the shared breath actions, so they work in any place and sect. A Black Silk puppet uses `char.beast` (kind "puppet on silk threads").

## Update 9: after a death, people change, more roads to cultivation

- **Posts and succession** (`data/roles.ts`, `core.npcDies → succeed`): when someone holding a post dies, their record moves to `<id>~<n>` and a successor takes the original id, so every scene names the living holder. Successors come from a list, then a unique generated name. `flags.news` holds what to tell the player at that place (`news.post`). Not done if Hollow Bell has fallen.
- **Hearing of deaths:** `npc.heard`. A death during the player's own action counts as seen; a death while time passes is heard about at the place (`news.death`), with a legacy item if opinion ≥ 30.
- **Portraits belong to people** (`npc.face`), not to ids.
- **Text names posts dynamically:** `nameOf(s, id, fallback)` replaced ~115 hard-coded names. `ChoiceDef.hint` can now be a function.
- **Climbing NPCs:** `npc.layer`/`npc.growth` (`CLIMBERS` in data/portraits.ts), grown yearly in `world.npcsClimb` (walls stall them 60%, or 30% for the gifted; rare Foundation).
- **Roads into cultivation** (`data/scenes/chances.ts`): buyers (village/Riverfork pools, cooldown 4 years, ages 15–35, after the test year), pawnshop page (40% real), old beggar (fed 3×, `hermitBreath` grade 1.1, returns at layer 3 to take the body), grave slip (hills), Ouyang service (capital, after 4 seasons, check), Black Marsh page (120 copper, now open to mortals), war pouch (35%).
- **Test `dead.test.ts`:** 300 lives; named people killed between scenes; no later choice or line may name a dead person as if alive (memory words and living successors whose names contain the dead one's are allowed).

Schema 7: `npc.face`, `npc.heard`, `npc.layer`, `npc.growth`.

## Update 10: changing faces, more event pictures

- `FACES` in data/portraits.ts: per person, ordered rules → variant picture (age, `npc.layer`, a grudge record). `faceOf(s, n)` gives the face of now; `npc.seenFace` is what the player last saw. In `act()`, if someone's face has changed and their name appears in this action's lines, a `portrait` line "<name>, changed" is added.
- Variants exist only for changes the simulation can produce; "god / demon / monster / sick" faces will come with the systems that cause them.
- Fixed 9 pictures from update 6 that had been attached to a later line (or a choice) when the opening `say` ended in `),`; they are now on the scenes' openings.

## Update 11: neighbour nations

- New locations `sunfall` (density 0.3), `moling` (0.45), `heng` (0.7); code in data/scenes/abroad.ts. Roads: west from the capital (`world.sunfall`), east from the capital (`world.great_heng` plus a writ of 30 stones or 300 copper, free past Qi Refining), the desert from Riverfork (`place.moling`).
- New methods: `sunBreath` (grade 1.1, Sunfall army), `corpseBreath` (grade 1.5, `taint: 3`, Mo Ling), `hengBreath` (grade 1.5, 200 stones; switching keeps 70% of qi). `Manual.taint` multiplies the grey taken in while breathing.
- A Heng cave sets `flags.rentedVein` (the core condensing check accepts it at a density ≥ 0.8 place, so Heng counts).
- `flags.bodyPromised` (Mo Ling): at death, the Corpse Court collects the body (line + chronicle).
- `world.planet_grades` (tier 4) is the first rumour of the planet layer.
- `makeName` re-rolls the given name if a person's name would equal a place ("Mo Ling").

## Update 12: foreign sects

- Three new sect ids live in their own files: `sunhall` (sect-sunhall.ts), `corpsecourt` (sect-corpsecourt.ts) and `hengcourt` (sect-hengcourt.ts). Each has an arrival scene, a hub, a division in `sect.peak` (fronts / workshops / duties), events, a Foundation Pill price and `desertAction`.
- `SECT_NAME` and `OUTSIDE` in sect-common.ts: deserting a foreign sect leaves you in its own city.
- Joining: Sunfall's `ab.enlist` → `sh.arrive`; Mo Ling's `apprentice()` → `cc.arrive`; the Heng hub's `hengGate` → `hc.arrive`. A genius root (heavenly, mutated, or dual at ≤ 20) joins Heng as an outer disciple; anyone else ≤ 35 joins as a Nine servant.
- The old loose Sunfall `campaign` hub action was removed (campaigns now happen inside the Hall).
- Abroad fight endings (`enemyOfficer`, `boneWalker`) keep sect members in their sect.
- New arts: sunFist, boneHide, skinMask, hengSword. Corpse ranks come from `flags.corpsesRefined`; bodies from `flags.bodies`. `flags.soulPromised` is set if you sign twice (nothing reads it yet).
- Five new posts with successors: chiyang, pang, he, kulou, wei.

## Update 13: the review

- data/scenes/review.ts. The world clock (world.ts) sets `flags.reviewT` = greatHeng + 36 months. At that time Qianyu's fate (`flags.qianyuFate`: absorbed / spared / kept / risen) is decided from flags: `reviewChampion` or `reviewHope` while in Golden Core → `assemblyPending` (flow.after routes to `rv.assembly`); `reviewMisled` and not `reviewGuided` → spared; `reviewBribed` → 50% `reviewDelayed` (+1200 months), else absorbed. Absorption pushes `qianyuAbsorbed` to world.events.
- Assembly score = core·8 + stage·5 + daoHeart/2 (+25 if burning 60 years of lifespan) − karma·2. Kept on check(score, 60); risen needs core ≥ 7 and check(score, 105). Failing costs 50% health, 12 months of injury and −8 dao heart.
- Kneeling first → absorbed, plus `governor` (the tribute event gives stones and karma).
- Consequences are once-only events: `rv.governed` (capital), `rv.children` (village), `rv.branch` (each Qianyu sect: −30% stones; stay, go east as a Nine, or leave) and `rv.kept` (sets `qianyuAncestor`). `rv.tribute` repeats every 12 months.
- Sold soul: `die()` collects it. A deserter with `soulPromised` gets `cc.thread` (pool 'thread', checked in flow.after, ≥ 24 months apart).
- New knowledge entry `world.grading` (tier 3, requires nation_tiers).

## Update 14: careers

- `GameState.careers` (schema 8; the migration seeds `official` for anyone who already passed the exam). Ladders live in data/careers.ts (`defineCareer`, `startCareer`, `gainXp`, `riseAction`, `alive`); scenes in careers-mortal.ts and careers-rogue.ts. `careers.ts` gathers the actions, and every rogue or mortal hub spreads `careerActions()`.
- The rise button appears at 60% of the needed xp. A failed try keeps 80% of xp. Merchants pay copper instead of making a check.
- Merchant prices: a good's base price × 0.6 in its home town, × 1.2 elsewhere, × a time wobble from 0.85 to 1.30. Capacity by rank: 8 / 20 / 50 / 120. Without escort rank 1+, there is a 12% chance of losing half the goods on the road.
- Rogue roads to a Foundation Pill: master alchemist (three herbs of 60+ years, 30 stones, a year; 20% furnace explosion; check vs 95), trading house (3000 copper at Black Marsh), minister (steal the court's box).
- The old capital `office` action was removed; the official career's "Serve the court" replaces it.
- `bountyMark` flees at 12% hp; `foeFled` pays half. Targets are your layer −2 to +1 (+2 once feared).

## Update 15: a home that lives

- data/scenes/home.ts. `noticeHome` (called at the start of flow.after) records `flags.lastHomeT`. Returning after ≥ 96 months with a spouse or children sets `flags.homecoming` and adds to `flags.awayYears`; flow then routes straight to `fam.home` (forced, not a roll). Waiting depends on the spouse's opinion ≥ 40; otherwise their role becomes 'remarried'.
- Per-child flags live in `flags['kid:<id>:<thing>']` (tested, wed, grand, resent, touched, climbed). A child with roots gets npc.layer and growth, so the yearly npcsClimb moves them on; the sect sets place 'coldpine'.
- Root chance at the test: 0.2, +0.15 if you have roots, +0.2 if you saved them with qi.
- `fam.last` triggers once the spouse's age ≥ max(58, lifespan − 3). Staying gives +6 dao heart; leaving gives −6 and `flags.regretSpouse` (for later heart demons).
- Village events: vil.festival, vil.feud and vil.zhao (`flags.zhaoFeud`), vil.bandits (`flags.villageGuardian`), vil.headman and vil.headyear (`flags.headman`), vil.immortal (Foundation+, `flags.villageImmortal`; a taken disciple becomes an NPC with a layer).
- Childhood knowledge: creation stores `flags.childhood` = {id: status}. The journal tags an entry 'grew up hearing' or 'grew up knowing' while its status still matches.

## Update 16: heart demons

- data/demons.ts (`DEMONS`: key, strength, find, appear, atone) and scenes/heartdemons.ts (`startTrial`, `hd.trial`, `hd.grave`, `TRIAL_DONE` registered by walls.ts and core.ts). This replaces the old `regret()` and `wall.demon`.
- Rounds: 1 at a wall (layer ≥ 6, never 'empty'); 2 at Foundation, or 3 if karma ≥ 6; 3 before the tribulation. The strongest unsettled demons go first, by strength + 10 × times grown.
- Face: check(daoHeart, 45 + strength [+10 at core]). Success gives +0.08 and `hd:settled:<key>`; failure gives −0.12 and `hd:grow`. Push through: −0.05 and grows. The total is clamped to [−0.4, 0.25].
- Foundation: the total goes into establish(); ≤ −0.3 also adds +1 meridian damage. Core: < 0 adds 1 wave, ≤ −0.2 adds 2; ≥ 0.1 heals 20% before the first wave. You cannot stop a core trial.
- Promises (spouse, lost, left) set `hd:owe:<key>` = npc id and are settled by `hd.grave` in the village (weight 40). "Not today" makes the demon grow.
- `flags.firstAwayT` (set in noticeHome) marks when you first left home, for the "lost" demon.

## Update 17: the Abyssal Sea

- data/scenes/sea.ts (`wuya` and `isles` hubs, `southRoad` from Heng, `flySouth` for Foundation+ from Heng, the capital and Wuya) and palace.ts (the `dp.*` dive). Densities: wuya 0.4, isles 0.9 (a core site).
- Crossing: junk passage at 20 stones needs layer ≥ 1 (mortals can't cross); past the layers you fly.
- The Drowned: naming them needs learning ≥ 40 or `flags.drownedWord`; `drownedNamed` ≥ 3 sets `drownedFriend` (and unlocks the Drowned child companion). Robbing them sets `drownedHate` (unused so far).
- World event `drownedPalace` ~120 (±7), open 12 months (`flags.palaceUntil`), one dive per life (`flags.palaceDone`). Three of five rooms, then the throne. The exit ambush happens 35% of the time when loot > 40.
- `flags.queenPearl` adds +2 to coreGrade and is spent in formCore. New: manual `tideBreath` (grade 1.7) and art `abyssPalm` (strike 0.55).

## Update 18: the bag

- data/items.ts is a *view* (`bagOf`) over the existing storage (herbs, pills, talismans, scrolls, items, flags.beastCores, drownedPearls, beastEgg), so no item-giving scene had to change. `takeOut(key, n)` removes from the underlying store.
- `char.container` (schema 9): bundle 6 / pack 12 / pouch 24 / ring 48. Stacks: pills, talismans and pearls 10 per slot; cores 5; everything else 1. Coins and stones take no room. Items matching /finger/ are body marks, not carried.
- flow.after runs `bagCheck` (after the homecoming check): the grey pouch opens at layer ≥ 1 (`bag.grey`), and being overfull forces `bag.full` until it fits. `bag.sort` is a voluntary drop from the hubs.
- combat.mercy: killing or robbing a cultivator gives a 35% chance to take their pouch, if yours is smaller and you have qi.
- Portraits used as scene pictures (`npc-*`) render with the `.scene-img.tall` class (3:4, max 300px) instead of being squashed into 16:9.
- Image generator: a new `itemStyle` for `kind: 'item'` (close-up still life, no landscape).

## Update 19: going to people

- data/scenes/people.ts. `goToPerson(state, id)` and `sendWord(state, id, how)` are UI-callable actions (they clone the state, log a choice, count an action, and run inside `withAction`). The UI's `meta()` gives them the same persist and undo as `choose()`. Both are allowed only `atHub` (the current scene is a HUB value) and when no fight is on.
- `REGION` groups places into countries for the talisman and for spiritual sense. Letters can be sent from village, county, riverfork, capital, heng, sunfall, moling and wuya: 15% are lost, and they arrive in 1–4 months via `flags.mail`, delivered by `mailDue` in flow.after (`p.mail`).
- Once-a-month limits per NPC (`<what>T:<id>`) on chat, gift, path talk and teaching. Gift value is weighed against the NPC's station (cultivator 200, mortal 40); more than 15× station brings suspicion (fear), or `covets:<id>` for greedy mortals.
- Companion: `flags.companion` / `companionT` / `companionHome`. The companion follows you (not into sects) and goes home after 12 months or if their opinion falls below 30.
- `p.visit` events in 8 hub pools: a friend in the same region with opinion ≥ 55 comes to you.
- New talisman `sound` (kind 'message'; hidden in fights; 3 stones at Black Marsh). `flags.heart:<id>` counts tender words, for 020.

## Update 20: bonds

- data/scenes/bonds.ts (`p.bond`, `b.wed`, `b.ask`). Spouses = living NPCs with role 'spouse' (any number; `home.spouses()`). The old 'sweetheart' is just one possible spouse. `npc.bonds` (optional array): 'sworn', 'master', 'disciple', 'dao'. `flags.master` = id.
- marryRefusal: opinion < 60; heart < 2 (`flags.heart:<id>` from welcome tender words); their layer ≥ yours + 6; already married and opinion < 75 + 5 × spouses. Each existing spouse takes −15 at a new wedding; at opinion < 0 they leave (role 'former spouse').
- Master: twice the qi from teaching, with no opinion gate. Disciple: growth +0.25, layer ≥ 0.3. Cultivating together: extra = monthlyGain × 3 × 0.4.
- home.ts now uses spouses() throughout: homecoming per spouse, `young:<id>` per spouse, fam.last per spouse; `flags.regretSpouse` = the id (true in old saves means 'sweetheart').
- AI talk: context.talkContext (person voice, feelings, memories, bond, recent lines; no secrets), prompts.TALK_SYSTEM, validate.validateTalk (forbidden terms rejected even in quotes; no digits, '!', hype, new capitalised names or breaking character), narrator.talkReply. The reply is recorded by `hearReply` (a meta action, only valid in p.talk or p.chat with that NPC). The UI shows "Say something to <name>…" there when the AI is ready.
- Disciples from age 6 (the bond menu shows from 6; marriage and oaths still need 16). Under 12: opinion ≥ 20 instead of 40, +0.05 growth.

## Update 21: Nascent Soul

- `char.soul` (1–5 = tribulations survived) inside realm 'core'; `inSoul()`. Not a new realm id, because many `inFoundation || inCore` checks would otherwise treat it as mortal. atPeak is false for a soul (it uses `soulTribReady`).
- shatterChance = 0.15 + 0.06·grade + (daoHeart − 50)/200 − 0.02·karma − 0.05·meridians + trial mod, clamped to [0.05, 0.75]. On failure: 25% death; otherwise core −2 (min 1), stage −1, +1 meridian, 24 months injured. On success: soul 1, maxHealth +300, lifespan ≥ 1000 + 20·grade.
- Trial kind 'soul': 4 demons, strength +20. SOUL_NEED = [0, 90k, 130k, 180k, 240k]; gain ×0.9 in sitSoul, and the multiplier is 6·(1 + 0.08·grade). soulWaves = 3 + soul (+karma). Each wave strikes as wave n + 2. soulRise: +80 maxHealth.
- Power: 1400 + 200·soul + 50·grade.
- Death: die() sets `flags.soulFlight` (unless the cause matches old age / lifespan / tribulation / soul). act() then revives you after the action runs (dead = false, combat cleared, health 1) and goes to `ns.flee`. Seize: +3 karma, body ×0.6, constitution −15. Corpse: uses your refined-corpse beast, +15 taint. Drift: 120 months, soul −1 (min 1), +1 meridian. soulPromised: the Corpse Court collects you; you join corpsecourt as 'bound soul'.
- people.ways: spiritual sense reaches any region for a soul.

## Update 22: balance pass

- Measured with a diligent-disciple bot (now tests/balance.test.ts, 24 lives per root, loose bounds).
- Changes: base gain 52 → 70; qiNeed exponent 1.2 → 1.12; wall depth penalty 0.06 → 0.045; a failed push loses a crack only 50% of the time; seclude() at a wall with ≥ 12 months rolls a crack at min(0.6, 0.25 + comprehension/300) per year.
- Known: pseudo roots reach layer 13 at ~77 (target 45–60). Cultivation speed is fine; mid-life deaths (missions, events, failed pushes) are what hold them back. Left as a design decision for the owner.
- enemies.due(): records are also marked done when a dead NPC has the record's name and no living NPC does (fight-made records use ids like 'spared:x:t').

## Update 23: the Central Land

- data/scenes/central.ts: Heng `eastRoad` → `jiulu` hub → NATIONS (luoyan T5, chiyuan T4, yunze T3, hanyue T2, xuanqiong T1). Gates use deep(): layer, 16+stage (Foundation), 22+stage (Core), 30+soul (Soul). Luoyan also allows an 80-stone writ. Densities run from 0.8 (Jiulu) to 2.5 (Xuanqiong). REGION 'central' for all six.
- Effects: `flags.arrayLore` (breakChance +0.05; the tribulation 'formation' option once, anywhere); `flags.flyingSword` (×1.15 power); `flags.titleHolder` (×1.3 power), via combat.powerBonus.
- Assembly: soul or core ≥ 7 → `flags.qianyuTier` = soul ? max(3, 7 − soul) : 8; fate becomes 'risen' (also restores an absorbed Qianyu and clears `governor`). Once per life (`qianyuApplied`).
- Title: xq.title at soul ≥ 3 in Xuanqiong (cooldown 120); the 'titleRival' fight (power 1500–2100, hp 1300).
- Knowledge: world.central_land, luoyan, chiyuan, yunze, hanyue, xuanqiong (tier 3); xuanqiong_title, cangwu_war (tier 4); world.alliance (tier 5, rumour only); place.frost_wastes (tier 3, the 024 hook).

## Update 24: north, east, forbidden zones

- data/scenes/north.ts. Hubs: `frost` (from Hanyue, density 1.3) and `thunder` (from Jiulu, needs deep ≥ 16, density 1.5); REGION 'wilds'.
- `flags.iceTribe` → frostBreath (grade 1.6, element ice; switching keeps 75% qi). fw.burial: the blood check (constitution + daoHeart/2 + deep vs 85) gives +200 maxHealth, +10 constitution, +10 taint (once; `ruinBlood`); otherwise 70% of max health in damage. `ruinNoticed` is a hook.
- `flags.thunderTemper` 0–3: wave damage × (1 − 0.05·temper). `flags.ancientArray`: the gate off-world, found and asleep (the hook for leaving the planet).
- Forbidden zones: weeping (from moling), lake (from yunze), severed (from chiyuan/luoyan), each unlocked by a tavern rumour event. Severed gives the severingSword art (strike 0.6).

## Update 25: the hidden worlds

- data/scenes/courts.ts. Doors (`courtDoors`, gathered into careerActions and added to the yunze/xuanqiong hubs): bells (village, after hollowBellFell), moon (yunze), emperor (xuanqiong, titleHolder or soul ≥ 4), and zangjing (xuanqiong). Courts need inCore. One visit each (`court:<id>`).
- Bells: free gives +8 dao heart and −3 karma; take gives +5 karma, +20 taint, and either soul qi +80k or 300 stones. Moon: 'truth' gives moonBreath (grade 2.0, the best). Emperor: `flags.arrayKey` plus an item (the key to the array from 024).
- Tomb (`tomb` hub, density 3.0, REGION 'tomb'): seek a dead met or family NPC once each (`shade:<id>`). If fond (opinion ≥ 30) it settles the spouse/lost demon owed to them. `tombMonths` +3 per river walk or breath; at 120 → `tw.keep` (dao heart check vs 70, or death).
- WORLD_BIBLE §7.1/§7.3 marked (built). Info/10-Cangwu-Map.md is the whole planet as built.

## Update 26: gear, phone, illness, walls

- Walls: the `lean` breath action at a wall (seclude 12 months, which rolls the wear crack); `ins.any` is a general insight event at any wall (weight 2, cooldown 24).
- Phone: the left panel shows `.mini` (name, age, health bar, Stats, Journal) at ≤ 760px; `.full` opens as a fixed overlay with a close button. The right drawer has a close button, plus a `.backdrop` (data-a closeall). Panels open one at a time.
- Illness: time.ts `closeTo()`. Close NPCs get `npc.ailing` {cause, left 2–8 months, hidden (25%, or 60% for proud/cold/silent/stubborn), told, treated} instead of sudden death; old age starts 12 months before the lifespan. Recovery chance = min(0.85, 0.15 + 0.3·treated), except old age. illness.ts: `ail.see` (here, not hidden), `ail.word` (far away; family, spouse or bonded), the p.talk sign line and the 'askill' chat option. flow.after: world catastrophes first, then homecoming/mail/bag/illness.
- Gear: data/gear.ts (schema 10: `char.gear` slots weapon/body/neck/ring, `char.kit` unworn). gearStats: power, guard (cap 0.5), speed, health; needsQi gear does nothing for mortals. combat: power × (1 + power), speed × (1 + speed), incoming damage × (1 − guard); cultivator loot 25% from lootTable(layer). joinSect gives a sectRobe (+ sunSpear for sunhall / boneBlade for corpsecourt). The Chiyuan sword is item 'flyingSword' (migration converts the old flag). `plain()` hides 'qi' in gear text until the word is known. wearItem/takeOff are meta actions (no time passes, not in a fight).
- Startup bug: village HOME_ACTIONS was an eager array spreading breathActions → extraBreath → condenseAction (core.ts), which hit a TDZ in the browser bundle only. It is now a function. tools/smoke-browser.mjs runs a CDP check of the real page.

## Update 27: people's lives, the item card, the item audit

- engine/npclife.ts `npcLifeYear` (yearly, after npcsClimb): each met or family NPC aged 15+ may marry (`partner`), have children, gain or lose fortune, move within their country (not family, faces or ROLES holders), or become friends/rivals (`rel`); the dead are mourned. Events go to `npc.life` (last 14). `sinceLastSeen` reports news since `seenT` (on p.talk) and `lastNews` is shown in the People tab. Family other than brother/sister/cousin is "settled" (no new marriage or children).
- data/temper.ts: a TEMPER line per trait (shown on p.talk); `wantOf(n)` is a stable hash of id + wantsMet. It is revealed by 'chat' (`wantKnown`), and met by a matching gift (react(..., key) → meetWant: +12 memory) or, for 'company', by talking.
- Item audit: bagOf derives fixed entries from flags (ruinsToken, rentedVein, governor, bodies; 0 slots, cannot be dropped). Items are pushed for luNotes and the Sunfall pass; gear blackPearl (Sea Lord); careers `onRise` gives the escort knife, Shan's arrow and Lou's map. 9 item images.
- Belongings item card: UI-only `sel` in app.ts; data-sel tiles/slots → itemCard (picture, description, gearLine, Wear / Take off / Leave it behind → dropItem meta action).
- The Foundation pill shows its true name only once cult.foundation is known too.

## Update 28: how people see you

- engine/standing.ts (read-only): `standing(s, n)` returns factors {power, position, age, looks, purse, name}, each with v (warmth) and f (fear), shaped by the NPC's trait. playerLevel uses the NPC layer scale (qi 1–15, foundation 16+, core 26+). seenLevel is 0 with hiddenBreath unless the NPC is 6+ above. apparentAge slows with realm (0.6 / 0.3 / 0.15 after 20). looksOf = a stable hash of seed+name, minus age, scars, meridians and taint, plus a fine robe. positionOf covers title > ancestor > governor > sect rank > career rank.
- `regardOf = opinion + standing.regard` replaces raw opinion in every decision in people.ts and bonds.ts (except divorce). fearOf drives manner(); with fear ≥ 30 a reluctant person still lends (memory −6). Flirting adds (looks − 50)/2.
- p.talk shows manner and "You can see why" (the top 2 factors), and sets npc.talked; a seen illness sign sets npc.signSeen.
- People tab: tap a name → profileCard (UI-only psel). Temperament shows only if talked or family; life events only up to seenT; health only if told or seen; wants only if known; factors only if talked.
- TEMPER covers every trait in use (test).

## Update 29: people come to you

- data/scenes/knock.ts `knockCheck(s, p)` in flow.after, right after illnessCheck: only when time passed, at most every 6 months, 60% when there is a caller. caller() priority: trouble (regard ≥ 15, a bad life event ≤ 24 months old, newer than npc.knockT) > feud (rel < 0 pair both here, flag `feud:a:b` undefined; set to 0 on asking) > child (regard ≥ 50, ≤ 12 months) > wedding (regard ≥ 10) > tribute (mortal, seenLevel > 0, fear ≥ 30, regard < 30, every 36 months) > talk (bitter/proud/cruel/sharp, regard ≤ −15, every 24 months; others here −3 opinion).
- npclife: family pairs only quarrel (kin reasons), never become friends.
- Rate: a settled life with 6 acquaintances gets about 1 visit / 4 years.

## Update 30: the robe ladder

- GearDef gains `minLevel` (playerLevel scale), `grace` (looks to others) and `look` (a full-figure outfit-* image, shown in the item card). `works()` also requires minLevel; `whyNot()` returns 'needs qi' or 'beyond you yet'; `gearGrace()` feeds looksOf and wealthy.
- New robes: cloudRobe (10, guard .20), starRobe (16, .24, speed .10), emberMantle (16, .24, power .08), frostSilk (21, .30, +30 hp), courtRobe (26, .36, +60 hp, counts as position 3). SHOP adds luoyan, chiyuan, hanyue and xuanqiong; the shop locks robes too deep for you. The Xuanqiong title gives courtRobe. lootTable ≥ 22 carries the higher robes.
- gen-images has a new `outfit` kind (outfitStyle). Designs are in futureGame/ForCultivationTextbase/Clothing.
- Fixes: the Central Land hubs lacked bagActions; the standing robe bonus used wrong ids.

## Update 31: places

- data/places.ts PLACES: location → {know (journal entry id), img, land}. markVisit runs at the end of every act(): s.flags.visits[loc] = {first, last, n}, and n counts arrivals. Chronicle entries now carry `where`.
- Places tab (placesPanel, UI-only plsel): lists places visited or known. A name shows only if visited or confirmed; otherwise the head of the rumour text. The card shows the knowledge text by status; air only if visited and 'qi' is known; people (data-psel-go jumps to the person card); graves (heard); SHOP (if visited); chronicle by where. The land is shown only if it is not a hidden term or the term is known.
- gen-images: `--prompts <file>`. clothing-prompts.json holds the 20 realm design figures (not used by the game), output to futureGame/ForCultivationTextbase/Clothing/realms.

## Update 32: the ladder, and heavenly palaces

- The adopted ladder is in futureGame/ForCultivationTextbase/docs/CULTIVATION_LADDER.md: our spine with Beyond the Timescape's countable sub-stages; immortals beyond the seal are the player's path; gods are a separate, opposing system.
- engine/palaces.ts: char.palaces [{anchor, name, t}]; cap = min(8, fires × 2); qi cost = 8000 + 4000 × count. anchorBoost multiplies an anchored art in art() (×1.5), the manual in monthlyGain (×1.12) and an anchored worn gear's stats (×1.5); anchored gear cannot be unequipped. A beast gets power ×1.5 once; a herb (300+ years) gives +60 max health; the memory of a dead loved person (heard) gives daoHeart +6. Each palace: +25 max health, +15 lifespan; combat +60 (core) / +70 (soul) per palace; shatterChance +0.03 each; playerLevel + count.
- data/scenes/core.ts: palaceAction (in extraBreath) → gc.palace → openPalace (12 months; p = 0.6 + 0.03 × core + daoHeart − taint − meridians; failure costs half the qi, 40 hp and an injury). Knowledge 'cult.palaces' reveals 'heavenly palace(s)'.
- The breathing anchor is always called 'the way you breathe' (a manual name can carry an unknown sect term).

## Update 33: orifices and dao infants

- data/scenes/orifices.ts: char.orifices (unset = fires × 30) and char.firesLit (set at establish). The 'orifice' action: 3 months, 500 qi, opens randInt(2,5) + constitution/25 (doubled with a vein pill); tear chance 8% (16% with the pill) gives a meridian. Fires = min(fireLimit, floor(orifices/30)), where fireLimit = min(4, firesLit + 1). 'lastOrifice' (4 fires, 120 open, once): 12 months; p = 0.3 + daoHeart/150 + con/200 − taint − meridians; success gives 5 fires, +40 lifespan, +60 hp; otherwise a 45% chance of death, else thrown back to 110 with +2 meridians. Combat adds 0.5 per orifice beyond firesLit × 30.
- Dao infants: char.infants; cap = soul + floor(palaces/4); 'infant' action: 24 months, 30,000 qi, p ≈ 0.55. die() consumes an infant for any cause except old age or lifespan (25% hp, injured). combat.lose restores the fight to end as a loss when an infant saved you.
- Knowledge: cult.orifices ('orifice'), cult.dao_infants ('dao infant').

## Update 34: every death has a reason

- time.ts: there is no sudden random death. Everyone gets ailing 'Old age' (12 months) at lifespan − 1. Illness risk (0.0002 / 0.0004 / 0.001 / 0.003 by age, ×1.5 if fortune < 0) always becomes `ailing` (2–8 months, a recovery chance) for everyone; the illness scenes still only trigger for closeTo.
- npclife: falling out stores `why` per pair (kin reasons, cultivators' reasons, ordinary reasons). grudgesYear: for each negative pair in the same place, 20% soften (reaching 0 means they made up), 30% deepen (down to −4); at ≤ −3 there is a 15% chance of violence. The striker is the higher layer, or the more ruthless. Lethal chance 0.25 (+0.25 cruel, +0.3 if 3+ layers above); kin never kill. robberyYear: a greedy or cruel non-family NPC with fortune < 0 robs a fortune > 0 neighbour 5% a year; 25% lethal (+25% if stronger). killedBy() records deathCause 'Killed by X, over Y', victim.killedBy, killer.killed[] (permanent) and a life event; the killer flees 50% (an ordinary person).
- Fixes: sh.shiwu 'tell' shows only while Pang lives; Lu Heng's grudge no longer names the steward.
- Cultivator NPCs: core.realmYears(layer) (1–15: 70 + 3.5·layer; 16+ 250; 26+ 500; 36+ 1000); livesTo(n) = max(n.lifespan, realmYears). time.ts uses livesTo; illness risk goes by age / livesTo, ×0.4 for cultivators, with QI_ILLS causes. At livesTo − 1 a cultivator gets 'The end of their years' (12 months; hidden 50%), then a last seclusion: 15% + growth × 10% success (13–15 → layer 16; 16–25 → 30% layer 26; otherwise +1 layer and +10 years), else 'Died in seclusion, trying to break through before the years ran out'. illness.ts: ENDS covers both ends; the doctor and physician choices are hidden for QI_ILLS. freshName(s, sex, surname?) gives unique names (addNpc default, family at creation, children, grandchildren).
- Cultivator afflictions come only from marks (core.markNpc): deviation (wall pushed, 10% of walled years in npcsClimb), wound (beaten in a grudge), demon (a cultivator killer), grey (2 for blood-rain survivors; 1%/month living in frost/thunder/tomb), corpse (moling/corpsecourt), curse (blackmarsh). Monthly chance = 0.002 × total marks; a weighted mark is consumed into ailing MARK_ILL[m] (3–11 months; hidden 40%, or 70% for proud/cold/silent/stubborn). No marks, no illness.

## Update 35: pets

- data/pets.ts: 12 PET_LINES {stages (kind, img, years), ability, grows, potential weights}. char.beast gains line, stage, potential, base, xp, hp, maxHp, bond, fedT. petOf() upgrades old pets (potential from a hash of name:bornT, never the RNG, since it can run during render). Power = base × [1, 2.2, 5, 11][stage]; XP_NEED 60/180/400; it grows only up to potential.
- scenes/pets.ts: petMonth (in time.pass): heal 10%, death by stage years, bond −1/month if unfed >12 months, whale +2 xp in density ≥ 1.2, drowned +2 at sea, shadow eats 0.6 taint/month for 3 xp each; bond 0 → leaves (the shadow returns 20 taint). Actions: feed (3 stones, +12 xp, or 15 copper, +5), feedCores (swarm, +30), mendPet (corpse/puppet), storm (thunder: 3 months; a luck/bond check, or it dies; horn 8% gold / 32% silver / 60% bronze = potential), swarmJar (Black Marsh, 150), shadowFollows (40% after killing greyBeast), violet stone (Luoyan, 300; prevents rebellion on the shadow's growth).
- combat: pet strike × ability (hunter 1.4, deep 1.5 at sea, devour 1 + 0.15 × stage); lightning stuns 10% + 8%/stage; the foe hits the pet 20% (45% standin/decoy); a pet at 0 hp dies; shield −10/15/25% damage; scout speed × (1.15 + 0.1 × stage); trick saves a losing fight 70%; won fights give +1 bond, +5 xp, and the thief finds stones. items.containerOf adds petCarry.
- Pictures: pet-<line>-<n> (36), fight-* (8), item-violetstone.
- Art style (Momo chose A+B+C): itemStyle, outfitStyle and a new illusStyle (kind 'illus', used by fight-*) share BASE = donghua linework + soft cel shading over an ink-wash, rice-paper base, painterly brush texture, muted palette, not photorealistic. Scenes ('style') and portraits are unchanged. 119 item/pet/fight/outfit pictures were regenerated; the old ones are in cultivation/drafts/old-style (git-ignored).

## Update 36: the atlas

- data/atlas.ts ATLAS (pure data, no imports): name, planet, region, density, img, know, land, words, settled, mark. PLACE_NAMES, DENSITY (+ road), REGION, places.PLACES, npclife MOVES (settled by region) and PLACE_WORDS, and time PLACE_MARK are all read from it. The Mark type lives in atlas. SHOP stays in gear.ts. tests/atlas.test.ts checks every place's picture and journal entry. futureGame docs/ADDING_CONTENT.md is the checklist for future content.

## Update 37: the Bone Wind Desert

- data/scenes/desert.ts: kuquan (pick: 14% duneWalker, 10% relic warSpear/boneCoat, else 3–25 copper; well rumours; events kqWind (wall crack), kqMirage (cangwu_war), kqCaravan), yinsha (Old Hollow-Eye: sell bodies 6 stones each +0.5 karma; refine corpse pet 20 stones (+50 xp, or newPet from a body); sandStep art 60; 'sky' lore → world.eye), whitesea (search: 3 months, +4 taint, motherEyes+1; 25% eyeborn, 15% storm, 22% cores, 16% relic incl. generalBlade, 3% life lamp (once), else stones; motherEyes ≥ 3 → 50% ws.mother: run / lie still (daoHeart + luck/2 + hiddenBreath 30 vs 75) / kneel (30% +8 daoHeart, 40% −10 lifespan, 30% death)). Life lamp: in Foundation +2 fires now; otherwise +2 at establish, or palaceCap +2 in a core.
- Routes: oasisStop on ab.desert; toKuquan on Mo Ling (once known). Atlas: kuquan, yinsha, whitesea (region 'desert'). Atlas gains `plain`; render's PLACE is read from it.

## Update 38: realm gaps, faces, attire

- combat: tierOf(level) gives 0 mortal, 1 qi (1–15), 2 foundation (16–25), 3 core (26–35), 4 soul (36+); GAIN [1.6, 1.4, 2.0, 4.0]; tierMult multiplies strike/foeTurn damage. reach(): defender soul vs lower attacker ×0.5 hit; foe ≥ 2 tiers above the player ×0.5 player hit (pressure). Flee: a soul vs lower tiers always escapes; a lower tier fleeing a soul ×0.3. foeLevel = data.layer, or estimated from power. The start-of-fight line warns of pressure or teleporting. titleRival layer 42, moonQueen 40. Talismans are unaffected (the bridge).
- data/attire.ts: dressOf (hide: cultivator layer ≥ 16 with a low-key trait and hash%3; bluff: layer < 6 with a showy trait and hash%5; cultivators themed by place; mortals rich/poor by fortune and role) → genericFace (FACE_LIBRARY gf-<group>-<m|f>-<y|m|o>, child faces under 14) and attireOf (base + MATERIAL by layer unless hiding + life marks + a lie hint if playerLevel ≥ layer − 4 or sense ≥ 70). faceOf falls back to genericFace; first meetings show the portrait plus the attire (sys); p.talk shows attire when there's no hand-written look; the person card has a Dressed row.
- gen-images: kind 'gface' (faceStyle, the chosen style). 60 portraits.
- Minor stages: STAGE_K {foundation 1.25, core 1.3, soul 1.4} multiply playerPower per stage/tribulation; foundationStats scales the same way (hp ×1.15/stage, layer 16 + 2·stage). playerLevel stays in its realm: foundation 16 + 2·stage + min(3, fires/2); core 26 + 2·stage + min(3, (grade + palaces)/6); soul 36 + 2·(soul − 1). titleRival power 3200 (contest 2800–3800), moonQueen 2600.
- Circumstances: TalismanDef.maker (level of the maker); kind 'seal' (swordSeal 520@20, thunderSeal 1700@30, ancestorSeal 5000@40). Fire/seal damage uses tierMult(maker tier, foe tier); a maker above the user means foeTurn first and ×0.45, with no second foe turn. Careless (30%, or data.ambush) on higher cultivator foes: the first strike uses max(1, tierMult) × 1.5. detonate(weapon | pet): damage at 2.5× player power / 3× pet power, max(1, tierMult); the item or pet is destroyed. Pet damage × tierMult(pet tier from levelFromPower, foe tier). Flee × 0.55^(tier gap) × (1 + flee art). Sources: Black Marsh swordSeal 90; Luoyan thunderSeal 400; Xuanqiong ancestorSeal 2500; the White Sea (seals 6%).

## Update 39: grades, stage 1

- data/grades.ts: RANKS 0–14 (+ DIVINE D1–D6), Quality (flawed .75 / common 1 / fine 1.15 / perfect 1.35), Mark (ancient / lifebound / relic), NAMES for 11 categories × 15 ranks, rankName, gradeLine, wieldEff(user, item) = 0.5^(item − user) above, herbRank (age), makerRank (talisman maker level).
- gear.ts: every GEAR item has rank, quality and marks; rankOfPlayer(s) from playerLevel; gearStats × wieldEff. arts.ts: rank and quality on all arts; combat.artPower = power × QUALITY_K × wieldEff × palace anchor; art(kind) uses artPower; strike(s, artId?); fight.ts lists each extra strike art (art-<id>), and the main strike names the best one. pills.ts rank; items CONTAINERS rank; BagEntry.grade via gradeFor (herb/pill when known/tal/scroll/gear/lamp); gearGrade. UI: item card note, Arts row with grades, pet card beast rank. Talisman names lose their article (withArticle helper); the status line uses TAL_SHORT.
- Technique categories: grades.School (fist, finger, sword, saber, spear, staff, movement, body, spirit, concealment, secret, divine, dao) + SCHOOL_NAMES; ArtDef.school on all 15 arts; GearDef.wtype on weapons; schoolFit (weapon schools ×0.6 without their weapon, ×1.15 with it) applied in artPower. Shown in the Arts row, fight actions (with a missing-weapon warning) and slips.
- Full catalogue (futureGame docs/TECHNIQUES_AND_ARMS.md): grades.School has 57 categories in 10 groups (SCHOOL_NAMES); WeaponType has 33 types (long/short/soft/paired/ranged/hidden/worn); TreasureForm has 22; WANTS maps weapon/treasure/sound/claw schools to the arms they want; schoolFit uses it. The flying sword's wtype is 'flyingsword'; pendants are 'bead', the jade ring 'ring'. silkStep is movement, sandStep escape, skinMask disguise, bellTremor sound.

## Update 40: a check-up

- tests/text-quality.test.ts: every realm in every atlas place, 90 random actions each; asserts no undefined/NaN/[object/null/${, doubled words, camelCase ids, picture keys, space before punctuation, empty parens, crashes or dead ends.
- Fixes: career 'Try to become' and bag 'You leave' articles. The time.ts recovery line was commented out by a mid-line '//' (scanned the codebase for the pattern: none left). Mortal illness: recovery 0.35 + 0.25 × treated (max 0.9); risk 0.0002/0.0003/0.0007/0.002 by part of lifespan. The bag stall action is 'stalls' (it clashed with the 'smith' career). Soul speed + 45 per tribulation. moonQueen 3700/1500/400. The best-strike label names its school.

## Update 41: words

- data/words.ts: WORDS (word, also, group, depth 0–5, means, myth, guess, region, old, secret, evident), WORD_FORMS (longest first), OVERHEARD per place + OVERHEARD_AT. engine/words.ts: knowledge.words records {heard, at, meaning guess|told|wrong|sure, text, by}; hearWords() after every act scans the action's lines (quoted = confusion line once per word); overhear() at hubs (15%) uses its own hash dice, never s.rng, so play is unchanged; makeSure when evident or the term is known. Being told never adds to knownTerms (the narrator only uses confirmed words).
- data/scenes/words.ts: npcDepth from layer/role/sect/place density/age; npcKnows with regional words (locals always; outsiders need depth 3); traits decide truth/lie/mock/pay/refuse; mortals (depth <= 1) pass on myths; p.words / p.wordpress (pay, frighten if a higher tier); hub action 'words' → teller / books / sect library. Shops: askseller (sly places inflate rank by 1, 60%) and appraise (30 copper) in knowledge.itemTold. Journal: "Words I Have Heard".

## Update 42: the Belongings window

- Belongings left the right-hand tabs. ui/app.ts: invOpen/invf, drawInv() draws #inv (a fixed overlay) from render.belongingsPanel(s, sel, filter); opened by [data-a=inv] (topbar on desktop/tablet; Bag in the phone mini bar) or I; closed by invclose, Escape, or a click on the backdrop. Bag tiles filter by key prefix (INV_KINDS); empty dashed squares show free slots (up to 48).

## Update 43: other paths, luck, fixes

- Body path: data/body.ts (BODY_METHODS with rank/cap, bands on the 1-45 scale, BODY_WALLS 5/10/15/25/35, bodyNeed, bodyYears, bathCost, HARSH places); engine/body.ts (temper, forgeByFight from combat.finish, breakBody; death only at walls 25/35, 4%); playerLevel = max(qiLevel, body level); playerPower takes the better plus 0.2 of the other; speed + 4/level. Body actions ride on walls.breathActions; methods at county (Gao), blackmarsh, hollowbell, chiyuan, sunhall (joinSect).
- Fortune pool (flow.after, 3%): f.hermit, f.spring, f.pill, f.thunder; improveRoot none>five>four>three>dual; Root-Washing Pill at Jiulu (twice).
- Walls: char.wallTries per layer; wallThought after 2 fails with <2 seams; wall.seek scene (walk / ask a stronger NPC here / danger / grave); wall heart demons: chance 0.12 + karma*0.03 (+0.1 weak dao heart), max 0.45, once per wall (flag hdWallMet:layer).
- NPCs: world.assignCultivation (deterministic hash; sect posts; servants mortal; a third growth 0), called from addNpc and npcsClimb for old saves; climb per realm with gates and rare opportunities logged in life. Marriage: marryChance (cultivators 0.02, those who love you wait unless you married or 8+ years away), wasMarried blocks a second; marryRefusal refuses the married. affinity() decides friend/quarrel.
- Pets: char.pets (others, max 6 in all); core.act keepOthers when the beast is replaced; callPet from the Inventory.
- Save points: slots.ts marks:<slot> (max 8), UI only; Mortal's Path can load only while alive; ui:points on the seeker death screen.
- knowsStones/stonesText (engine/words) wherever the stones are named; knownTerms gets "spirit stone(s)" once believed. methodGrade(manual). Journal sort (JournalFilter.sort). Inventory rename. p.talk greets once per visit; the weapon want reworded.

## Update 44: waiting, save slots

- npclife.patience(s, n): per-NPC hash. Mortal 4-7 years (2-5 if 28+); cultivator Infinity if patient/serene/honest/quiet/gentle or hash < 0.4, else 30-70% of years left (min 10). marryChance uses it; after you marry, a lifelong waiter still waits. Cultivators may marry up to 0.8 of livesTo.
- Save points are numbered slots (MAX_POINTS 24, SavePoint.pos, savePointAt, freePos; old points keep their order). Each stores "Choosing: ..." from choicesOf. Loading works in every mode and after death ('ui:points' on every death screen); 'ui:reload' stays Dao Seeker only.
- Walls: WALL_RATES table (walls 3/6/9/12 x seams 0-4: 55-95%, 30-88%, 12-80%, 4-74% for a five root); root adj (speed-0.2)*0.12; max 0.97. Failure weights: bad = depth*1.3 + (no seams ? 0.5+depth*0.4 : 0) + ...; death per push 0.8% at wall 3 to 7% at wall 12 with no seams.
- Chances are SHOWN as numbers (the user's call; overrides CLAUDE.md 6.3, which kept them rough): chanceLine/pct in engine/cultivation; feel and feelDoor always add it; push, pill, Foundation and body-break buttons carry it as hints; a failed push says "The chance was N%"; condenseChance extracted and shown in gc.ready; ns.ready shows the shatter chance and the cost of failure.

## Update 45: body realms and stages

- data/body.ts: BODY_REALMS (Tempering 1-15 ~ Qi Refining; the Five Furnaces 16-25 ~ Foundation; the Unbroken Body 26-35 ~ Golden Core; Titan Blood 36-45 ~ Nascent Soul) and BODY_BANDS as stages (skin/sinew/bone/marrow/blood by 3s; five organ furnaces by 2s; Unbroken early/middle/late/peak; Titan marks 1-5 by 2s). bodyTitle for the status panel.
- BODY_WALLS [3,6,9,12,15,21,25,30,35,37,39,41,43]; BODY_DOORS 15/25/35; BODY_WALL_RATES per wall (3-12 equal to the qi WALL_RATES). Door 15 needs body.kindle (beast kill at foe level >= 10, or the chiyuan vents). Door 25 is narrated as lightning. Death on a failed break: 2% from level 21, 4% from 25.
- New method titanBlood (cap 45), from the bones in the Tomb-World (body level >= 26, constitution check). ironShirt cap 6.
- Body-wall actions bodyendure (harsh place, season, ~50% forge) and bodygrind (anywhere, year, ~30%) so a body wall never dead-ends.

## Update 46: the whole body ladder, both paths

- data/body.ts: built realms 1-45 = Tempering (Bronze Skin, Iron Flesh, Steel Sinew, Iron Bone, Jade Bone), the Five Furnaces, Mercury Blood (E/M/L/P), Jade Marrow (five washings). BODY_GIFTS shown in the status. BODY_LADDER holds all 17 ranks + Heaven-Treading as data (docs/CULTIVATION_LADDER.md "The body path"). Method 'unbroken' is now the forge-smiths' Mercury Blood; 'titanBlood' is the giant's marrow (ids kept for saves).
- Abilities: bodyGuard (skin, up to 30% of each blow); time.ts heals faster from 10 (50%) and 26 (always, x2 health), furnaces burn 0.3 toxicity/month each; combat.burnBlood at 26+ (15% health); core.die: Jade Marrow survives a non-age, non-wall killing blow once per 600 months (flags.marrowSaved).
- Fights: combat.finish calls trainByFight (6-35% of a level, x2 if the fight was real).
- Both paths: otherShare 0.4 when |body - qi| <= 5, else 0.2; failed push death weight x0.5 if body level >= qi layer; tribulation waves up to -30% by body level; bath x2.1 with qi.
- Balance: bodyPower Mercury Blood 580+55/level, Jade Marrow 1300+110/level; reach(): only a qi soul (qi tier 4) steps through space.

## Update 47: training at home counts

- engine/body.practice(s, k): with a method and not at a wall, adds k of a season's tempering (3.5 x grade x (0.6 + con/100)). Village 'train' (dike) k 0.4, 'boxer' (Gao) k 0.7.
- boxerteach shows in 'village' as well as 'county'. The Chiyuan method ('unbroken') is now offered as the Mercury Blood method and needs body level 16.
- Status row 'Fists' (render.fists) from martial >= 5, in words.

## Update 48: changing fate, a root that fades

- cultivation.rootFade: 0 through Foundation, 0.5 in the Core, 0.75 in the Soul. monthlyGain root speed = speed*(1-f) + 0.55*f, times mind = max(0.5, 1 + f*((daoHeart-50)/100 + (comprehension-50)/150)).
- improveRoot sets flags.rootWashed and, from none, says where to go (the red-wheeled buyers; the mountain's servant intake).
- Event fSpringLead (pool village, once, weak root, tested, age 14-40): the herb-woman; flags.springLead 1 (asked) or 2 (paid 5 copper). village action springhunt: a season; hurt 35%/20%; found 35%/60%; found -> f.spring.
- Event servantIntake (recruit.ts, pool village, cooldown 36): age 15-18, no sect, root none / washed / never went to the test. A lit stone -> join coldpine as servant via rec.farewell.

## Update 49: who knows whom

- npclife.acquaintance(s, a, b) -> { p, how }: how they live (village 0.9; same town circle 0.7 by role regex: market / street / learned / neighbours; both rich or both poor 0.3; chance 0.06; servants' hut 0.8; cultivators on a sect by level gap 0.9 / 0.35 / 0.08; cultivators in a mortal town 0.5; mortal-cultivator 0.2 servant-outer disciple, 0.12 village, 0.02 elsewhere, x3 warm cultivator, x0.2 haughty, x1.5 greedy mortal; same hometown 0.5) then personality (open x1.3, shut x0.6 each); mortals 35+ years apart x0.3.
- Off-screen friendship/feud roll: rand < 0.06 * p. 'how' kept on both (n.how[id]) and told in the life line; howTheyKnow() in the kn.feud text; kn.feud also needs regard >= 5 with the second person and couldKnow; grudgesYear drops feuds between people who couldn't know each other (old saves).
- tests/reasons: the blood rain is a reason.

## Update 50: inner walls, more body ways in

- cultivation.innerWall: Foundation or Core at stage 1 with qi >= need[1] (not in the Soul). atWall includes it; wallKey(s) = '3'..'12' | 'found' | 'core'. INNER_RATES found [3,18,36,54,68]%, core [2,15,32,50,64]%; root adjustment times (1 - rootFade). push: inner depth 4 / 5 for failure costs; success = stage + 1 (+15 / +40 health). sitFoundation/sitCore stop at the wall. wallTries and hdWallMet keyed by wallKey.
- walls.stronger and people.ts NPC advice compare n.layer to qiLevel (not layerOf, which caps at 15).
- Body methods hillLegs (cap 9; village, hunter rank >= 1, Old Shan), militiaDrill (cap 12; county, 16+, 20 copper), hammerBook (cap 15; capital, 120 copper).
- standing.readLevel(s, L, concealed): qiLevel 0 -> null (mortal / body-only read nothing); L <= me exact; same realm and <= 2 (+2 with sense 70+) above: rough; up to 1 realm above (+1 with sense 70+): realm only; beyond: unfathomable; concealed shows nothing unless me >= L + 6. Used by the People panel (climb) and combat.readFoe (no more "Qi Refining, layer 18").

## Update 51: Soul Forging, the Hundred Gates, the ship

- Soul Forging is realm 'core' + soul 5 + char.forged 1-4 (inForging). canForge: soul 5 and qi >= SOUL_NEED[5]. Forged in fz.weeping (fs.ready/heat/hammer/quench); forgeChance = 0.3 + (dh-50)/250 + core*0.02 + palaces*0.01 - taint/200 - karma*0.02 - meridians*0.04 + choices (endure +/-0.06, stones +0.05, forget the dearest NPC +0.12 or hold +0.02/-0.05, quench song +0.15 / blood +0.06). Fail: 1/7 death, else soul 4, qi 0. Success: lifespan 2000 + core*30, +400 health, law of Thunder.
- FORGE_NEED [_, 320k, 420k, 560k, 720k]; stage n -> n+1 needs secrets >= n; inner wall at forged 2 (INNER_RATES.forge 2/12/28/45/60%, failure depth 6). Gain x9 (1+0.08 core)(1+0.1 laws); rootFade 1. qiLevel 46 + (forged-1)*2 + min(3, laws/2). Combat tier 5, GAIN 3.0; power (6500 + core*60 + palaces*80 + laws*350) * 1.3^(forged-1).
- data/secrets.ts LAWS (thunder, sorrow, slaughter, stillness, frost, rot, life, weight), each with a condition on the life lived; 'seeklaw' (a year, comprehension + dh/2 vs 55 + 8/law). combat.callLaw once per law per fight (strike/still/drain/ward).
- Avatar: char.avatar { name, path 'sit'|'body' }; blood (5 years, 150k qi), refined corpse (1 year), a living body (karma 4). engine/hooks.MONTH_HOOKS: sit adds 0.3 x monthlyGain; body practices 0.25. core.die: wakes in the avatar once (not age, tribulation or wall).
- Body: the Hundred Gates 46-55 (method hundredGates cap 55 from the Severed Peak, body 40+, con + level vs 100); walls 45 (door), 50; bodyPower 5200 + 420/level; gateStrike ignores reach.
- Stories: fs.singer (inSoul, soul >= 4); sv.ship (pool fortune, once, on Cangwu, soul >= 3; teaches world.cultivators -> nation_tiers -> planet_grades -> alliance, then world.azure_ember); sv.ancestor (pool fortune, once, forged). Knowledge: cult.soul_forging, cult.laws, cult.avatar (tier 3), world.azure_ember (tier 5). Picture: surveyship.
- Story check: svShip now fires by world time (age >= 280, on Cangwu, any cultivator; weight 40 in 'fortune'); 'go' to the deck needs a soul or the title; others 'watch'. 'guide' needs knowledge of the Cangwu War and empties the bells and moon Courts (their flags set). WORLD_BIBLE §6.1-6.2 maps everything to Xian Ni's structure (shape only).
- WORLD_BIBLE §6: a fourth star system, the Mistveil (after Xian Ni's Cloud Sea): biggest and emptiest, under 100 worlds, nearly all Grade 7+, hidden in a fog laid long ago against the Skywarden. Not in the game yet (nothing off-world is).

## Update 52: the map

- data/maps.ts: MAPS (qianyu, west, cangwu) with marks (x, y in %; group 'map' marks stand for a whole map, 'out' for a neighbour at the edge), spots (forbidden zones), and terrain drawn in code (render.terrainSvg; SVG with a turbulence filter). Every atlas place is on exactly one map (test).
- Roads: ChoiceDef/ChoiceView.to; road choices tagged in the scenes; ROADS is the network (from, to, choice id, months). In a place's hub scene, choices with `to` leave the list (the map shows them).
- Travel: travelFrom (not dead, not in a fight, in the hub scene; a sect hub has no roads); roadClosed(s, road) asks the scene at road.from (shallow copy of state) whether it would offer that road; planTo = shortest route over open roads through known places, else the reason (unknown way / a road's own lock / the sect). The UI's Set out re-plans, sets `journey`, and runs the first road choice via choose(); the next road is offered as "Go on toward…" in the hub scene; any other choice ends the journey.
- Fixes: HUB gains kuquan, yinsha, whitesea; desert choice texts gated on knowsTerm. Image generator has a 'map' kind/mapStyle (unused for now: AI cannot draw an invented geography reliably).
- Painted maps: MapDef.img (public/img/map-qianyu|west|cangwu.webp) and title; marks placed on the painted landmarks; names in ink (no plaques, no rings); .fog over unknown places. Tools: tools/gen-onemap.mjs (nano-banana / flux-1.1-pro, optional reference images: nano-banana copies a reference's landscape, so text-only for new geography), tools/gen-map.mjs (img2img / canny / kontext experiments). Every paid picture needs Momo's yes first.

## Update 53: the star map, the planets, the gate

- Star map 'stars' (MapDef, img map-stars = flux-schnell picture desaturated "Calm 2"); marks may carry a planet sprite (Mark.planet, Mark.size); glimmers for unknown worlds. Opens on world.azure_ember / world.alliance / being on Kuanglan. Cangwu's map also opens once the gate is crossed.
- Planet sprites: tools/make-planets.py (cut the ball, lift shadow, halo, ring by kind) -> public/img/planet-<kind>.webp; sources drafts/map/p-<kind>.png (flux-schnell). Size plan in WORLD_BIBLE 6.1b.
- Gate: north.ts 'gate' (to kuanglan) shows with flags.arrayKey + place.ancient_array known; needs inForging. tm.gate: first crossing 35% health, later 15%; flags.gateCrossed; teaches the word Cangwu. Atlas planet 'kuanglan'; place.kuanglan (tier 5, requires world.alliance). kl.arrive teaches the world chain; hub 'kuanglan': hall, register (100 stones, flags.allianceRegistered), rings (not open yet), breathe, home (to thunder, 15%). ROADS thunder<->kuanglan.

## Update 54: the long centuries, review fixes

- core.die: one rescue per near-death; flags.savedT; any rescue (infants, avatar, marrow, soul flight) blocks all others for 120 months.
- Gate: inForging OR body level >= 46. Kuanglan clerk text varies.
- soul.ts birth: sect rank 'ancestor' (else envoys, +500 stones).
- data/scenes/highworld.ts, pool 'high' (flow.after, p 0.07 when soul >= 1): hiFragment (cooldown 1200, Cangwu), hiGrown (an NPC with |regard| >= 20 and layer 1-35 rises to 36+; love: walk/cold; hate: fight grownFoe/sorry), hiWar (once per 2400; flags.greatWar, warSide), hiBlood (age 200+, cooldown 900; a descendant NPC), hiWarden (once, soul >= 2; refuse -> fight wardenHand, end sets flags.skywardenKnows; accept -> flags.wardenHand, +150k qi, taint +35, karma +4; think -> flags.wardenWatched). Knowledge world.fragments (tier 4), world.warden_hands (tier 5).
- WORLD_BIBLE 1.3 (threat by level), 1.4 (immortal fragments), 1.5 (three kinds of immortal, and gods).

## Update 55: the new screen (REGRESSION.md step 1), letting time pass

- Layout after the reference game Momo gave (functions only, our own look): a header card (your face from the gf- library by sex, age shown, sect colours or means; name; the realm in the words you know, from render.qiView, shared with the old panel; a qi bar; health; purse; where), the moment as a framed card (from your last choice on; its frame by kind: place, sect, people, fight/danger, heaven, fate, birth, death; "with" + face + how they feel when it is with someone; the choices inside, coloured by style), a bottom bar (Self, Bag, Time, People, Journal) and sheets that slide in (Self, Journal/People/Places/Chronicle, Menu). ui/shell.ts holds the renderers; app.ts the wiring.
- Self sheet: the body in the middle (the worn robe's full figure if it has one, else your face), the four worn things and the companion around it, attack/guard/speed/health, then the old status panel (all its knowledge gates unchanged).
- A fight is drawn: the foe's picture (or face), its state in words with a bar, your health in numbers, the exchange.
- A breakthrough (realm, stage, core grade, tribulation, soul forging, body level going up) opens a screen with the new name and before → after for health, attack, speed. "Breakthrough" only once the word cultivation is known, else "Something gave way".
- Lifespan is NOT shown (CLAUDE.md: hidden from the player), unlike the reference.
- Time: HUB_EXTRAS (engine/core.ts) adds choices to every place's hub scene; flow.ts adds waitChoice 'time' (input 3 / 12 / 120 months, else 3). Living on, gaining nothing; month by month with after(p 0.1); stops at the first thing that moves you (another scene, a fight, a move, death) and says so before it ("6 months pass. Then something does not let you be."). Quiet months keep their new lines, repeats dropped once.
- Road age limits shown locked with the reason (14 Black Marsh, 13 Riverfork, 15 capital, 16 Sunfall / desert / Heng). maps.knownPlace also counts the roads you can see from where you stand (fix: carried to the desert, never having seen Riverfork, every route home was refused).
- Fix: the soul's tribulation, when a rescue (a spare infant) took the killing wave, cleared itself and left you on its page with nothing to answer; now the same wave comes again, as in the core's tribulation.
- Keys: C self, J journal, Escape closes sheets first. Icons are gold line SVGs, no coloured emoji. Font Cinzel for the gold capitals.
- tests/screen.test.ts: time (offered in hubs only, 1–12 months, the line), faces exist, breakthrough detection, the fight card, and 25 random lives never showing an unknown word in the header, card, bar or sheet.
- The look (Momo chose direction A, "ink brush on dark", over hanging scrolls and a plain book page): no boxes and no gold double frames. Surfaces are dark silk with brushed edges (-webkit-mask-box-image with ui-edge.png; browsers without it get a plain rectangle); paintings are mounted on rice paper with a brushed edge; card kinds are red seals with one character (地 人 戰 危 天 宗 命 生 終); choices sit on a wash of ink in their style's colour with an ensō around the mark; dividers and bars are dry-brush strokes; danger and death carry a splatter. tools/make-ink.py paints the pieces (white on transparent, used as masks): ui-edge, ui-stroke, ui-dab, ui-enso, ui-seal, ui-splat, ui-wash. No paid generation.
- People: a card each (face in an ensō, name, what you are to each other, how they feel as five dots and a word, news, what you can do), grouped Family / People I know / The dead. Journal: a small seal per entry for how sure you are (知 I know, 信 I believe, 聞 they say, 誤 I was wrong).
- People is its own sheet (the People button); the Journal sheet holds Journal / Places / Chronicle.
- The Bag (Momo chose option 1): full screen on a phone, a large window on a desk. The container and how full it is, the purse, tabs by kind, big tiles; a tapped thing's card slides up from the bottom without moving the grid. What you wear is only on the Self sheet; tapping a worn thing (or the companion) there opens the Bag with its card, where it can be taken off.
- "Where" is "Location" (status panel and a person's card).
- Speech: a new log kind 'talk' ("Speaker: what they said"), used by overheard lines (engine/words.overhear) and the tea-shed / dockside rumours. The screen shows the speaker small and gold, then the words. The AI narrator does not rewrite talk (it is not in NARRATED), so gossip always reads as said.
- The overheard lines were rewritten (Momo: they read like knowledge, not like someone talking): a person always speaks (never "At a stall:"), in their own voice (I, you, my cousin, I heard), hearsay where it is hearsay. Each line teaches exactly the words it taught before (checked line by line), every taught word is inside the quotes, and the speaker's description never holds a hidden term. tests/talk.test.ts keeps all of this true.
- People, from the reference's NPC screens (Momo: improve our NPC functions and their screens):
  - The moment's header with someone: their face, what they are to you (render.relationOf), five dots and a word for how they feel.
  - People tabs: All / Family / Others / Remember you / The dead. Marks on a card: here, ill (only as far as you know), wants something (only once you know what).
  - "Those who remember you": the enemies records (engine/enemies.ts), grudges (red seal 仇) and debts (jade seal 恩), in their words, only the ones you know of (met, or word reached you: e.warned), not the dead.
  - A person, closely: their life as a line of years; what they remember of you as their own quotes.
- Growing apart (npclife.driftYear): after DRIFT_AFTER = 6 years without seeing them, writing to them or living where they live, liking fades by 2 a year down to 5, and "stopped asking after you" is written into their life once. Hatred cools by 1 a year only after HATE_COOLS_AFTER = 25. Never fades (holdsFast): family (sworn siblings are family), a spouse, a dao companion, a disciple, your master, someone whose heart is yours (that has its own clock, npclife.patience). Kept in x.nearT; seeing them (sinceLastSeen) and sending word set it.
- The recap after letting time pass (npclife.recapSince): what happened to the people where you are, and who died there, said after the time and before whatever stopped it; it counts as seen.
- Other people's news in your words (engine/plainwords.inYourWords): NPC life events are written plainly ("reached Foundation", "an old cultivator's cave"); before you know the words they are said as a villager would ("broke through a wall that holds most people for life", "an old immortal's cave", a place you have not heard of). Used by the recap, the news when you meet someone again, "Lately", a person's life, and what enemies say. This also closed an older leak (meeting news printed realm names), and the People screen's "Last you knew" / Location now use the same place naming as the header (it printed the village's name before it was known).
- tests/people-more.test.ts: fading and what holds fast, hatred cooling, the recap, words, rememberers only when known, filters, and random lives never showing an unknown word on the People screen.

## Update 56: souls (REGRESSION.md step 2a)

- save/souls.ts: a soul is { id, name, mode (regression | mortal), remnant, earned, gifts, lives (past lives), terms (every word it confirmed in any life) } and the life it is living now, if any. At most SOUL_MAX = 5. Stored as `soul:<id>` with an index `souls` and `lastSoul`. Autosave keeps only the life as it is now: no "moment before", no save points (REGRESSION.md §9).
- Old saves become souls once (`souls:migrated`): every old slot becomes a soul named after its character; Dao Seeker and Reincarnation become Regression (also schema 10 → 11 in save/migrations.ts); a life that had ended becomes the soul's first past life (a Regression soul is then between lives, a Mortal one has lived its life). The old slots and save points are left where they were, unread, never deleted.
- Export / import a whole soul. Import always makes a new soul and never replaces one: a soul whose id is already here is refused ("A soul cannot be in two places"), and there must be room. An old one-life export becomes a new soul. A life imported already dead is kept by the soul as a past life.
- engine/game.newLife(seed, mode): a life begun inside a soul does not ask how it ends. create.mode (for anything else) offers Regression and the Mortal's Path only. Death offers only "Close the coffin".
- The soul screen replaces the title and the slot list: Continue (the last soul with a living life), the souls (seal 輪 Regression / 凡 Mortal; Soul Level; Soul Remnant; living / between lives / has lived its one life / not yet born; Continue or Begin the next life; Past lives; Export; Release, asked twice), a new soul (its name, and how its lives end), Graveyard, Import, Settings. Outside a life no realm or place names are shown (§1.6), only names, ages and lives.
- A death: bury (the graveyard), the soul keeps the life, the tomb. A Regression soul's tomb ends with the pull backwards and "Let go"; between lives it offers the next life. (The reckoning and the menu between lives are steps 2b and 2c.)
- tests/souls.test.ts: migration (modes, a dead life, once only, old saves untouched), schema 10 → 11, save/load with nothing older kept, keeping a life once with its words, the soul limit, Soul Level, export/import (whole; refused while the soul is here; an old export; garbage refused).

## Update 57: the reckoning (REGRESSION.md step 2b)

- engine/reckoning.ts (pure): reckon(life, the soul's ledger) → lines, total, the new ledger. As REGRESSION.md §4: a death before 16 earns exactly 1 and nothing else; otherwise the floor 3; how far it got (qi 1–3 / 4–9 / 10–15: 5 / 10 / 15; Foundation 30; Core 60; Nascent Soul 120; Soul Forging 200); firsts once per soul, ever (each realm +25; a sect +5; each new land, by atlas region, +3; heaven's lightning survived +10); confirmed knowledge the soul never had, +1 per 3 (max 30); deeds +1 each (max 10).
- Deeds are the Chronicle's lines that are not being born, dying or going somewhere; their kind is the first word; each kind counts once a life, and pays 100% / 50% / 25% in the soul's 1st / 2nd / 3rd+ life with it. A life that ran its course (old age, the years ran out, or past four fifths of the lifespan) +5. Years lived: nothing.
- core.die records the cause in flags.deathCause.
- save/souls.closeLife: a Regression soul is reckoned (remnant and earned grow; the ledger is kept on the soul; the past life keeps its lines); a Mortal soul keeps the life and earns nothing. A life already kept is never counted again (reopening a dead life, an import).
- The reckoning screen after the tomb ("Let go"): "What survives the grinding", each line in turn, the total, the soul's Soul Remnant and Soul Level, and the level rising if it did. Realm names only in the words the soul ever confirmed (§1.6).
- tests/reckoning.test.ts.

## Update 58: between lives (REGRESSION.md step 2c)

- data/gifts.ts: the gifts that work now (REGRESSION.md §6): Deeper Remembering (memory slots 1 → 5), Clear Remembering (held memories come back believed, Soul Level 2), Three Cradles (3, then 5 cradles, Soul Level 2), Old Bones (+2 each hidden gift, most +6), Hardy Vessel (+5 years, most +10), Steady Breath (+5% qi, most +10%), Calm of Many Deaths (heart demons 10% weaker, Soul Level 4). The four whose effects come with 2d's memories (the face that killed you, faces from before, old hands, a map of dreams) are added then; nothing is sold that does nothing.
- souls.ts: buyGift / whyNotGift (cost, rank, Soul Level, Regression only); a death offers what the life knew for certain except what it grew up knowing (memoryOptions); holdMemories keeps up to the slots, the first ones believed with Clear Remembering; cradles are rolled once and kept on the soul until the next life begins (no rolling again by looking again).
- A new knowledge source 'past_life': neither words nor experience, so alone it never confirms; trusted (Clear Remembering) makes it believed. Held memories come back at the end of the birth, after the childhood ones, with one line about dreams.
- game.newLife(seed, mode, { gifts, held, fate }); returnAsBefore(birth, mode, newSeed): the same birth replayed from its seed (name, family, body, root; a village-given name is replayed the same way so the dice match), then s.flags.reseed switches to new dice at the end of the birth. Each life keeps flags.birth; the soul's past life keeps it.
- Enter a new life: fate chooses where and into what family (or the player picks one of the cradles); the player names the child and chooses son or daughter. The soul's first life is still made freely.
- The flow: the tomb, the reckoning, then between lives: what will you hold on to (gifts), what will you refuse to forget (if the life knew anything), how will you return, be born. "Begin the next life" on the soul screen goes the same way; a soul never skips it.
- tests/between.test.ts.
- The soul's home (after the reference game's home screen; Momo: "a menu like my friend's game, before even creating a character"): the game's name and painting, the soul (seal, name, lives, Soul Level), how the next life begins as painted cards you tap to be born (the first life: be born, made freely; later: Return as myself, with that child's face; Enter a new life, or each of the cradles), the Bridge Between Lives as a banner (the gift menu; it can be looked at during a life, but gifts are bought only between lives), Your soul (Soul Level with a bar to the next, memories held, past lives, gifts held), the Mortal's Path, and the footer (graveyard, export, import, settings, other souls, Game Night). A death's memories are still chosen right after the reckoning (from what that life knew), then home.
- One soul (Momo chose: one soul and one slot for the Mortal's Path). Opening the game goes straight to the soul's home; a new player only names the soul (it always returns). The Mortal's Path is its own slot: one life, earns nothing, costs the soul nothing; a new mortal life may begin when the last has ended. Souls a browser already had (from old saves, or imports) are kept behind "Other souls", to open, export or release; no new ones are made there.

## Update 59: the Wheels of Fate (REGRESSION.md §14.3)

- data/fates.ts: 22 fates on three wheels: the Testing Stone (roots, 15 / 135), the Brush of the Body (traits, 30 / 270), the Red Thread (families and fates, 30 / 270). Grades Yellow / Profound / Earth / Heaven at 60 / 28 / 10 / 2%. A Heaven fate takes 2 slots.
- engine/wheel.ts (pure): draw(wheel, state, n, roll). Each wheel keeps its own counts: Heaven by the 50th draw, Earth or better by the 10th; every ten-draw holds at least one Profound. A duplicate raises a star up to ★★★, then refunds Soul Remnant (the wheel's refund table).
- save/souls.ts: collection, wheels (counts), fates (chosen); castWheel, whyNotFate (slots, one root, one family), toggleFate, fatesForLife. Fate slots by Soul Level: 1, 2 at Level 2, 3 at Level 4, 4 at Level 7.
- A birth brings the chosen fates (owned, within the slots); returning as yourself brings none.
- ui/wheel.ts: the wheels screen (tabs, pity left, cast once / ten times, rates, the wheel's fates), the collection, the fates screen.
- tests/wheel.test.ts.

## Update 60: Deeds of the Soul, higher earnings

- Momo: "20–60 a life is too low". engine/reckoning.ts pays about twice as much, and much more for the deep realms (REGRESSION.md §4 has the table).
- data/deeds.ts: 34 deeds in five groups (the path, people, the world, the end, the soul), 20 to 600 Soul Remnant each. noteDeeds marks them done (from the life being lived and from the soul); they are claimed on the soul's home, one at a time or all; claimed Soul Remnant counts as earned (Soul Level).
- tests/deeds.test.ts; tests/reckoning.test.ts updated to the new numbers.

## Update 61: fates on the soul's home, draw any time, the draw animation

- Momo: "those thing from shop and gacha should be equip in home". The soul's home has the Wheels banner and a loadout panel above the life cards: the equipped fates as chips (seal, name, stars; a Heaven fate wide), empty slots, locked slots with the Soul Level they open at, and the gifts always held. Tapping it opens the fates screen.
- Draw any time, also during a life; the line says it shapes the next birth, not this life.
- ui/drawanim.ts (PixiJS + GSAP, loaded only when a wheel is cast): mist and motes, a burst in the middle of the screen tinted by the best grade (Heaven: lightning, a flash, a shake), then each fate stamps down as a seal with an ink ring and unrolls as a scroll, centred. A tap skips to the end; a second tap closes it.
- Momo found the code-drawn openings poor ("look ass") and asked for Chinese ink-brush animation, "brushy more than anime". Each wheel now opens with an AI clip (public/vid, about 3.9 MB in all): a still made with nano-banana, then animated with minimax/hailuo-2.3-fast (about $0.25 a clip). The light is made white and tinted per grade with ffmpeg (only bright pixels inside a box), so one clip serves four grades. Painted-in fake characters and seals were removed by hand. Pictures with people must not be used as references (the model copies the people).
- GPT-6.3 Astra was looked at (Momo asked): it makes video by writing code, not by painting frames, so it would not give the brush look.

## Update 62: echoes of past lives (REGRESSION.md step 2d)

- engine/echoes.ts: what a life leaves in the soul besides its held memories: how it ended (and the fight, if a fight did it), the named people it knew well (|liking| ≥ 30, twelve at most across lives), the arts it mastered, the places it was sure of, the walls it broke, the laws it found. save/souls.closeLife merges it into soul.echo (Regression only). The gifts decide what comes back (echoForLife); a mortal soul gets nothing.
- Five memory gifts (data/gifts.ts): The Face That Killed You (25): a dream at birth, and "Something in you says: run" when the same foe or person starts a fight. Faces From Before (30 / 60): 2 / 5 faces; meeting them the first time, you know them and how they felt; they do not know you; your own family only when you return as yourself. Old Hands (50, Soul Level 3): an art mastered before is practised twice as fast. Map of Dreams (40): places come back as rumours from a past life, shown fainter on the map ("a dream from another life"). Echoes of the Dao (60 / 140, Soul Level 3 / 5; Momo suggested dao comprehension): a wall broken before shows its first seam on arrival, once a life; rank 2, a law found before comes easier (+20, and it is the one found).
- None of it is power at birth (tested): no stats, root, qi, lifespan or arts change.
- engine/turns.ts: the turns of the world (REGRESSION.md §3), rolled once a life with its own dice. The first: the old root in the low hills grows in the burned gully, under the little falls or among the fox graves (secret.root_*). An old herb-woman in the hills sometimes tells this life's truth; digging where a memory says confirms it (a root of 240–320 years) or proves it false ("never grown here this time").
- The soul's home shows "Echoes that come back" under the gifts, or a hint that past lives left echoes the Bridge can let back in.
- tests/echoes.test.ts (15). tests/ai.test.ts test 4 now plays seed 24: the new actions changed seed 21's random path, which then narrated exactly 10 times (the test wants more than 10).

## Update 63: more turns of the world (REGRESSION.md §3)

- Momo: "make it many event possible and make it interesting and make sense". engine/turns.ts now holds six turns, each rolled once a life; REGRESSION.md §3 has the table. Each has knowledge entries that are learned by living through it (so a soul can hold them), and an act that only a memory unlocks, which can be wrong.
- The riders from the Gourd Hills (engine/world.ts): a third of lives, the reed village burns the year you turn 15 or 18, before the war. With the memory, in the year before: take the family to Qingli (30 copper; ev.raidSpared, everyone lives, they look at you differently), or beg the village head for a watch on the dike (a check; family deaths x0.3, village x0.3). The year passing with no riders proves it false (flow.after).
- The girl with the good teeth (ruins.ts): her betrayal is the life's turn, not a coin each time. With the memory, "keep your knife where she cannot see it": if she turns, you take her share; if she was honest, she sees the knife and leaves.
- The first pedlar of a life (events.ts): real in one life in four (later pedlars 8% as before).
- The fallen stranger: the old 40% "voices behind you" line now follows the turn, and the flag it set (s.flags.hunted, never read before) brings two men in blue to the village well asking for the pouch (give it back, lie, or run). With the memory: hide him under the pines.
- The black cough: the first illness takes this life's turn of parent. With the memory: buy the medicine before anyone is ill; when it comes, the first dose goes in on the first night (+45, against +30 for walking to Qingli then).
- Fixed on the way (found by a test's random walk): a sick friend in a sect could be visited by a non-member, which left you in the sect's halls taking its missions (a crash at the end of the centipede fight). The visit is now only offered outside sect grounds.
- tests/echoes.test.ts (25 in all). tests/people-more.test.ts plays seed 6 (seed 3's test friend now moves away, which restarts the drift clock).

## Update 64: the Stone of Names (the leaderboard, Regression step 3; REGRESSION.md §10)

- engine/peak.ts: every action notes the life's peak (s.flags.peak: realm, stage, the age it first stood there). A PastLife keeps it. bestOf() is a soul's best: furthest, then fewer lives, then younger.
- leaderboard.js (repo root): GET /api/withered/board?mode=&soul= and POST /api/withered/score, through server.js. Upstash Redis (one hash per board: wb:regression, wb:mortal; field = soul id) when the two settings are present; otherwise a file in the temp folder (WITHERED_BOARD_FILE to move it). Refuses: unknown realm or stage, an age past twice the realm's lifespan, a life beyond lives + 1, a Mortal entry with more than one life, a second entry within a minute, and a soul copy with fewer lives than that soul already posted. Names are cut to 32 characters, without < > or control characters. Soul ids are never sent back.
- save/board.ts: postBest() after a breakthrough, at a life's end, and on every visit to the soul's home; it remembers what the board already has (localStorage wb:posted:<soul>) so nothing is sent twice. fetchBoard() for the screen.
- ui/souls.ts boardScreen(): two tabs (Regression, the Mortal's Path), this soul's row in gold, and the soul's own place shown under the top 50 if it is lower. A realm is named only if the viewing soul confirmed the word in some life or stood in that realm itself; otherwise "??? (a realm you have not heard of)" (§12 test 9).
- vite.config.ts proxies /api to localhost:3000 while developing.
- tests/board.test.ts (12): peaks, bests, the server's refusals and ranking, the board in the soul's words.

## Update 65: great foes and their habits (Regression step 4, part 1)

- Six foes now fight in patterns (data/habits.ts): the grey wolf, the riders from the hills, the man in the grey robe, the thing in the mist (the centipede), the bronze figure in the ruins, and the file-leader with the gold tooth (a camp brawl, so a safe place to learn). Each has 2 or 3 moves.
- Before a move there is a tell (a picture of what it is doing). Each has one right answer: guard (heavy blows), step aside (a new fight choice, shown only when a tell is up: lunges, charges and swords a guard will not stop), or strike now (an opening: a sure hit, and its move never lands). Answered right, a guard takes a quarter of the blow and a step takes none; answered wrong, the blow is heavier than an ordinary one (k 1.3 to 2.2). Some moves do more when left alone: the centipede's coil and the file-leader's bear hug hold you (no running next round), the wolf's circling makes its next blow harder, the grey robe's drawing breath mends him (35%). Dodging the bronze sword leaves it stuck in the floor for a breath.
- Not every round: the first round always shows a tell; after that about a third of the rounds are plain blows, as before (never two running, never while it is stunned), so there is time to hit back.
- Seeing a move once teaches it (habit.<foe>.<move>, section dangers, experience only). After that the tell names it and gives the answer, and the right choice is marked. A dying life can hold a habit as a memory; carried into the next life it is "something in you remembers this", and the choice is marked "something in you says: this".
- Three habits are turns of the world (habitWolf, habitRogue, habitGuardian; one life in three): the wolf's leap is a feint at the legs, the grey robe's shining fingers are for show and the palm comes underneath, the bronze figure's clicking is a spring being set, not a winding down. The same tell, the other answer. Living through it proves a held memory false.
- Balance, measured at an even match over 300 fights (win %, reading the tells / striking blindly / before): wolf 100/82/85, riders 100/91/90, grey robe 74/23/12, centipede 100/86/81, bronze figure 99/55/55, gold tooth 62/10/2. Striking blindly is about as good as it was; reading the tells is the reward. The opening blow is x1.25 (a careless foe's is still x1.5).
- tests/habits.test.ts (13).
