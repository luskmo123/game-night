# Withered Bones

Game Night #7: a harsh, text-based, single-player xianxia cultivation game.
The design lives in `futureGame/ForCultivationTextbase/` (CLAUDE.md, docs/WORLD_BIBLE.md, docs/NPCS_AND_CHOICES.md). Decisions made while building are in `docs/DECISIONS.md`.

## Commands (run inside this folder)
| Command | What it does |
|---|---|
| `npm install` | first time only |
| `npm run dev` | play locally with hot reload (http://localhost:5173) |
| `npm test` | engine tests (Vitest) |
| `npm run build` | type-check + build into `../public/cultivation/` (commit that folder) |
| `npm run images` | generate the illustrations with Replicate (see below) |

## Pictures (Replicate)
1. Create `cultivation/.env.local` containing `REPLICATE_API_TOKEN=r8_...`. This file is git-ignored; never commit the token.
2. `npm run images -- --draft` makes cheap test pictures (flux-schnell). `npm run images` makes the real ones (flux-dev). `--only village,gate` limits the run, and `--force` redoes existing pictures.
3. `npm run build`, then commit `public/img/` and `../public/cultivation/`.

The prompts and the shared ink-wash style are in `tools/image-prompts.json`. Add a line there and use the same id as the `img` of a log line in a scene.

## Layout
```
src/engine/   pure rules: state, rng, core (scenes/choices/checks/people), time, events, game (entry)
src/data/     content: realms, roots, backgrounds, names, herbs, rumors, scenes/*
src/save/     store (IndexedDB + fallback), slots, migrations
src/ui/       app.ts (screens) and style.css
tests/        engine tests: determinism, whole random lives, save round-trips
tools/        gen-images.mjs + image-prompts.json
```
To add content, add a scene or an event in `src/data/scenes/` using `defineScene` / `defineEvent`. You don't need to touch the engine.
