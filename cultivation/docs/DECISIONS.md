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
