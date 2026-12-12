# Brief for implementation agents

You are implementing part of **"Heimweg nach Orth"**, a mobile web game gifted to Stephi (who lives in Sydney) by her brother in Austria. She travels across a cartoon map of the home town Orth an der Donau, beats a mini game at each station, and at the end at home (Neusiedlzeile 62) picks her Christmas present. Read `PLAN.md` sections 2–4 for context.

## Stack
Phaser **3.90** (`import Phaser from 'phaser'`), TypeScript (strict), Vite. Logical resolution **540 × 1080 portrait**, scaled to fit (`GAME_W`, `GAME_H` in `src/config/settings.ts`). Arcade physics is enabled globally with zero gravity (set gravity per body / per scene if you need it: `this.physics.world.gravity.y = ...`).

## Hard rules
1. **Only edit the files you were assigned.** Don't touch `src/core/*`, `src/config/*`, `main.ts` or other games. If you think a shared helper is missing, write a local helper inside your own file and mention it in your report.
2. Don't run `git` commands, don't install packages, and don't start long-running dev servers. Verify with `npx tsc --noEmit` (must pass with zero errors) and `npx vite build` once at the end.
3. **Touch-first:** everything must be playable one-handed with taps, drags or swipes on a phone. No keyboard needed (adding arrow-key support as a desktop extra is fine). Tap targets ≥ 60 px.
4. **All visible text in German** (Austrian flavour welcome: "Servus", "daham", "Hoppala", "Leiwand!"). Keep it short and warm. Stephi is an adult, so the humour should be family-in-joke style, not childish.
5. **No external assets.** Draw everything with Phaser Graphics/shapes/text or the generated textures below. No images from the web, no audio files.
6. Must stay smooth on a phone: no per-frame object allocation storms; reuse/destroy objects; keep particle counts modest.

## The framework (read these files first)
- `src/core/BaseGame.ts`: **every mini game extends `BaseGame`**. Read its doc comment carefully. Key points: `super('G_Xxx')`, implement `create()`, call `this.addHud(status)` and `this.setStatus(...)`, use `this.easy`, call `this.winGame(msg?)` / `this.loseGame(reason?)` exactly once and stop game logic once `this.ended` is true. **Reset all state at the top of `create()`** (scenes restart on retry). If you override `init`, call `super.init(data)`.
- `src/core/petArt.ts`: texture keys `head-<petId>` (use `headKey(id)`), `createPet(scene, id, x, y, {size, body})` for a big-head cartoon pet (container; head is the origin, body hangs below), plus generic white textures `dot`, `star`, `paw` (tint them). **Never reference photo paths**: real photos will later replace the head textures automatically, so the code must work with both a placeholder and a photo (square, transparent PNG head).
- `src/config/pets.ts`: `PETS`, `CATS` (8, incl. `dolores`, the fat red cat, the star), `DOGS` (`golden1`, `golden2` = golden retrievers, `aussie` = Australian Shepherd), `petById`.
- `src/core/ui.ts`: `COLORS`, `txt()`, `outlined()`, `button()`, `panel()`, `confetti()`, `floatText()`, `FONT`.
- `src/core/sfx.ts`: `sfx('jump' | 'flap' | 'coin' | 'good' | 'bad' | 'hit' | 'pop' | 'whoosh' | 'meow' | 'woof' | ...)`.
- `src/core/save.ts`: progress (`Save`).
- `src/config/stations.ts`: station list (name, host pet, story, howto, map position).
- **Reference implementation:** `src/games/MemoryGame.ts`. Match its structure and quality bar.

## Design targets for mini games
- **Duration:** a typical adult player should win in roughly the time given in your task; first attempts may fail, but it should feel fair. Difficulty ramps up gently within a run.
- **Easy mode** (`this.easy`): make it clearly easier (lower target, slower speed, wider gaps, more lives). Show the target in the HUD.
- **Juice:** a little squash/stretch, tweens, screen shake on hits (`this.cameras.main.shake(150, 0.01)`), `floatText` for points, sfx on actions. It should *look fun*: colourful, bouncy and rounded, not programmer art. Draw backgrounds that evoke the station (castle, Danube beach, village square, dam, floodplain forest, church, village shop, living room with Christmas tree).
- Give a 3-2-1 or "Tippe zum Starten" moment before action games start, so the player isn't killed instantly.
- Put the pets in the spotlight; use pet names from `PETS` in texts where it's fun.

## Debugging
`npm run dev`, then open `http://localhost:5173/?debug=1&scene=G_Xxx` to jump straight into a game. (You may not have a browser; the orchestrator will test visually.)

## Report back
When done, report briefly: what you built, the tuning numbers (targets, speeds), anything you're unsure about, and any shared helper you wished existed.
