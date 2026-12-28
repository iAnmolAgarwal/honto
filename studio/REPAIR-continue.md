# Continue the repair (28 Dec, after 11:17 PM)

Your ribbon is exactly what the founder asked for: tied, whole, flowing, clear of the face. Go on in `BRIEF-repair.md` where you stopped, in the middle of part 2, and keep `REPAIR.md` up to date.

What changed while you were away (memory, nothing you can see):
- `src/alive/alive.ts`: a living scene that has been off the screen for 1.5 seconds gives up its canvas (1 by 1) and gets it back, at the same size, just before it plays. A module must not rely on an old picture still being on its canvas.
- `src/opening/scene.ts`: three seconds after the opening is over, its canvas, context and textures go (about 500 MB). It loads again when a game has ended. So everything the opening makes must hang on its own context, and nothing may stay in module variables that a second `openFilm` can't replace.
- The living scenes and the opening's picture have no depth buffer any more, because everything draws with `depthTest:false`. **If the tower boxes of part 5 need one, turn it on for the opening only** (`depthBuffer` in `makePost`).
- Check: `lockf -k ../lab/.heavy env PROFILE=-shots node ../lab/pages/weigh.mjs` (memory and pictures per second, scene by scene) and `opening-again.mjs` (does the opening play in the second game). Graphics memory during a round is 510 to 720 MB now. Please keep it there.

Two things to look at in part 1: his hand stands very close to the RIGHT label in the face-off, and the ends of the cloth lie on the roof of the right tower, where orange on white is harder to read.

## Also new since 8 PM: the same pictures for less work

The opening was the only slow part (up to 28 ms for one picture on the founder's M3). It now needs 5 to 7.5 ms on average and 16 at the most, and every picture is the same as before. Please keep these when you change `src/opening`:
- `seen` in `transitions.js` says from which moment of a cut the second picture can be seen, and until when the first one. Only those are drawn. **If you change a cut's shader, its two numbers in `ALONE` have to fit again.**
- In the whip and the rush each pixel reads only the picture it shows. In `cardFrag` empty pixels stop early, and the storm edge is only worked out at the edge.
- `sky.visible = false` once the giant is fully up, because he covers it. If your sky above the giant (part 6) needs it, turn it on again there.
- The film has `resize` and `dispose` now. A new render target must be resized in there too.
- `src/shared/pace.ts` is the one place that decides whether a scene draws smaller. The old `slow`/`level` counters are gone from all six modules: use `pace.step(now)` in the loop and `pace.begin(...)` at the start, as they do now. Before, a television with 30 pictures a second counted as a slow computer and got a picture half as wide.
- Every module draws everything once while it is being prepared, also what is hidden at first. Something you add must be part of that, or its first appearance takes 50 ms.

Checks (each about a minute, `lockf -k ../lab/.heavy env PROFILE=-shots node ../lab/pages/<name>`): `hiccup.mjs` and `hiccup-leap.mjs` (late pictures), `blank.mjs` (empty canvas), `gpu-cost.mjs` (chip time for each scene), `slow-screen.mjs tv` and `weak`. `opening-same.mjs` compares `src/opening` with a copy in `src/opening_before`, picture by picture.

After Neon's review (9 PM), also keep these:
- `film.js` loads in small steps with `await breath()` between them. It happens again while the end of a game is on the screen, and one long step there makes the winner's picture hang. Something heavy that you add needs its own `breath()`.
- Drawings reach the graphics chip as `createImageBitmap`, unpacked in the background. An ordinary `Image` is unpacked on the way there, and everything stands still for up to 100 ms.
- `arena.js` and `finale.js` have `redraw()` instead of `preserveDrawingBuffer`.
- In `arena.js` and `spirit.js` the parts that only move have two triangles. The bending ones keep their fine grid: a coarser one shifts the ink lines.
- Compare with `alive-same.mjs` (copy `src/alive` to `src/alive_before` first) and `hiccup-end.mjs` (the ways into the end scenes).

