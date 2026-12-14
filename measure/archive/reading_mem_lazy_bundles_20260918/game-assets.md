# Game asset check: Task 2.7

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14. Tree: `271fe6c70` (code at `23c6a20`). Risk: R-3 of `spec.md`.

No code changed. Paths are relative to `apps/reading-advantage/`.

## Method

- Grep of the four games and their imports for `new Image`, `new Audio`, `AudioContext`, `fetch(`, `useImage`, asset paths (`/games/...`), and `useEffect`.
- A column-0 scan of the 14 non-test files in `components/games/vocabulary/{wizard-vs-zombie,rune-match,dragon-flight}` and `components/games/game`. It looks for a statement at module scope that is not an `import`, `export`, `const`, `function`, `type`, or `interface`. The scan found none.
- The same scan on the imported modules `lib/games/*`, `hooks/useSound.ts`, `hooks/useInterval.ts`, `hooks/useDirectionalInput.ts`, `components/games/ui/VirtualDPad.tsx`, and `store/useGameStore.ts`. It found none.
- Reading of the loading code of each game.

## Result

No game reads an asset, opens an `Audio`, or opens an `AudioContext` at module scope. Every load runs in a `useEffect` after mount, or in an event callback. No game assumed that its module was loaded at page load. `phase10-vocabulary-matching.tsx` mounts a game only after a click (`activeGame` state), so the lazy chunk adds no work before the click.

The only module-scope asset code is string building: `ASSETS` in `DragonFlightGame.tsx:114-148` (`withBasePath(...)`), `ENEMY_SPRITE` in `game/Enemy.tsx:7`, and `CASTLE_CONFIG` and `GAME_CONSTANTS.backgroundImage` in `lib/games/magicDefenseConfig.ts:5,25`. These build path strings and request nothing.

## Per game

| Game (chunk owner) | Assets | When they load | Does the lazy chunk delay them? | Risk |
|---|---|---|---|---|
| Wizard vs Zombie (`WizardZombieGame.tsx`) | 4 PNG: player, zombie, orb pose sheets and `tile-ruins.png`, loaded with `new Image` | `useEffect` on mount (`:123-155`), in parallel with `Promise.all`. The game shows "Initializing Grimoire..." until they load (`:334-345`), then the start overlay (`hasStarted`, `:355`). Sound: `useSound` makes `new Audio('/games/sounds/<type>.mp3')` only inside `playSound`, on a game event | Yes, by one chunk fetch. Before: the image requests started at the click. After: the chunk loads first (`game-loading` shows), then the image requests start. The two steps run one after the other. | Low. A failed image load only logs `console.error` (no change from before). |
| Rune Match (`RuneMatchGame.tsx`) | 8 PNG: four monsters, three rune sheets, `background-tiled.png`, loaded with `new Image` | `useEffect` on mount (`:192-236`, retry with `retryCount`). The game shows "Loading assets..." and a "Retry Loading" button on error (`:441-458`) | Yes, by one chunk fetch, same one-after-the-other order. | Low. The existing loading state and retry cover the later start. |
| Dragon Flight (`DragonFlightGame.tsx`) | 11 PNG through `buildAssets()` (`:250-285`): gates, boss, player sheets, army, three parallax layers, loading background, two projectiles. Also one CSS `url()` of the player sheet (`:1394`) | `useEffect` on mount (`:506-530`). `isLoading` shows "Loading Assets" and keeps the start button disabled (`:1360`, `:1558`). The prop `preloadedAssets` is passed only by `DragonFlightGame.test.tsx`; `phase10` does not pass it | Yes, by one chunk fetch, same order. This game has the most assets (11), so it has the longest second step. | Low to medium (R-3 held). The loading screen already blocks the start button, so the first frame is not affected. On a slow network the student waits for the chunk and then for 11 images. |
| Magic Defense (`game/GameContainer.tsx`, `GameEngine.tsx`) | CSS `url()` background images only: `background.png`, the castle sheet, and the enemy sheet. No `new Image`, no JS preload. Sound through `useSound`, as above | The browser requests each image when the element that uses it renders (after the start screen), not at mount | Yes, by one chunk fetch. The CSS images start when the elements render, as before. | Low. No preload exists, so there is no earlier step to lose. |

## Findings

- F-2.7-1 (no action): R-3 holds. No game has a module-scope asset read, so no game needs a code change for the lazy chunk.
- F-2.7-2 (for the review task, Low): the lazy chunk adds one fetch before the image requests start (a chunk then image waterfall). The loading panel of Task 2.6 covers the chunk wait, and each game's own loading state covers the image wait. A prefetch of the game images with the chunk would remove the waterfall. The spec puts prefetch of the game chunks out of scope, so this needs no change in this track. The Phase 4 manual verification (R-2, Slow 4G) is the place to look at the two waits.
- F-2.7-3 (no action): `useSound` plays `/games/sounds/<type>.mp3` and falls back to a synthesized tone. It runs in a callback after a game event, never at load, so the lazy chunk does not change it.
