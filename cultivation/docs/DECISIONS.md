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
