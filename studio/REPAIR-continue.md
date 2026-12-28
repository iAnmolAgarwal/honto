# Continue the repair (28 Dec, after 11:17 PM)

Your ribbon is exactly what the founder asked for: tied, whole, flowing, clear of the face. Go on in `BRIEF-repair.md` where you stopped, in the middle of part 2, and keep `REPAIR.md` up to date.

What changed while you were away (memory, nothing you can see):
- `src/alive/alive.ts`: a living scene that has been off the screen for 1.5 seconds gives up its canvas (1 by 1) and gets it back, at the same size, just before it plays. A module must not rely on an old picture still being on its canvas.
- `src/opening/scene.ts`: three seconds after the opening is over, its canvas, context and textures go (about 500 MB). It loads again when a game has ended. So everything the opening makes must hang on its own context, and nothing may stay in module variables that a second `openFilm` can't replace.
- The living scenes and the opening's picture have no depth buffer any more, because everything draws with `depthTest:false`. **If the tower boxes of part 5 need one, turn it on for the opening only** (`depthBuffer` in `makePost`).
- Check: `lockf -k ../lab/.heavy env PROFILE=-shots node ../lab/pages/weigh.mjs` (memory and pictures per second, scene by scene) and `opening-again.mjs` (does the opening play in the second game). Graphics memory during a round is 510 to 720 MB now. Please keep it there.

Two things to look at in part 1: his hand stands very close to the RIGHT label in the face-off, and the ends of the cloth lie on the roof of the right tower, where orange on white is harder to read.
