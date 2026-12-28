# Astra: the last pass on the runner's scarf and the breaking faces

Your repair is in the game and it is a big step: the leg, the towers, the spirit and the arm are right, on both sides, in every picture. Four fresh reviewers went through 1,000 pictures again. What is left is short. The founder wants this pass to be the last one, and the demo video is recorded from it.

**The goal in one sentence:** the scarf looks like it was drawn by the same hand as the runner, it is tied around his arm, and people see it in every shot.

Reports with places, causes and crops: `../docs/frame-check/leaps-right.md`, `leaps-left.md`, `opening-a.md`, `opening-b.md`. Numbers of the leap films are file numbers (049 is picture 48). The reviewers' repairs are suggestions they did not test. If you see a better one, take it.

## The work, in this order. Finish and check each part before the next.

**1. One scarf, the one from the approved drawing.** Look at `public/pictures/platform.webp` or `ready.webp`: the band gathers into the cloth, without a separate knot, the edges are ragged, there are several torn tails, and the folds are hard ink strokes. In the leap films it is a strap with a nut on a plate and square-cut ends (`binding.py`, `wrap()` and `ink_ribbon()`). In the opening it is a smooth satin ribbon with a button (`src/opening/ribbon.js`: the ball, `crease`, the soft gradient, the tails cut off by the mesh). Make both the same torn cloth. The band follows the arm and never sticks out past the sleeve. The way the cloth moves, its length and its side stay as they are.
The opening ends on the same view as the living rule scene (`public/pictures/platform.webp`, `src/alive`), so the last picture of the film and the first of that scene should show one and the same cloth.
Crops: `../lab/pages/shots/frames/check/opening-a/cloth-knot-film-vs-master-drawing.jpg`, `check/leaps-right/01-cloth-is-a-strap.jpg`.

**2. Three places where the scarf sits wrong** (inked on after the render, so no Blender):
   - LEFT, landing 082 to 108 and both safe verdicts: the band lies on the front of the hood, so the scarf grows out of his head. The arm is behind the hood, so the hood belongs in front of band and cloth.
   - LEFT, close fall 061 to 072: the band covers the top of the hood. Same cause.
   - Both sides, leap 032 to 046: the cloth covers the giant's mouth and nose just before the blow. Let it stream lower, along his back.

**3. The scarf on the orange sky** (fall 080 to 108 and all four fall verdicts, both sides): orange on orange, contrast 1.0 to 1, so it is gone in the very shot in which the founder looked for it. The scarf stays orange. A thin paper-white edge outside the ink line, only where the sky is orange, is my suggestion.

**4. The breaking faces** (`verdict()` in `src/fall.py`, both sides, small renders):
   - Truth: the angry half slides down over the calm face, the glowing eye in two pieces, past the mouth and over the tower. Let the eye go dark when the crack opens, and let the pieces fly outward, away from the calm face. The last picture is beautiful and stays.
   - Lie: one white piece comes back after everything is over (fall-lie 027 to 031, safe-lie 026). Once a piece is gone it stays gone.

**5. If the landing and the held fall are rendered again anyway:** the smoke with a ruler-straight right edge beside his head, the pink stains and loose strokes in his coat, the stone under the LEFT scarf, the open hand that snaps 23 degrees in one picture.

**6. The runner in the opening** (`public/opening/crouch.webp`): the left sleeve ends in a square corner with loose chips, and the forearm is cut off without a hand. In the approved drawing the sleeve is round and the arm disappears behind the coat.

## Done by me, so leave it
Length of the cloth in the opening, the camera at the hit, the light on the cloth behind the title, near birds, loose stones and stains on the tower roofs. Look at `git log` and `git diff before-repair-2` before you touch `film.js` or `towers.js`.

## What is settled
Everything the first brief calls settled. And: `safe` and `fall` identical up to picture 47 on each side, first and last pictures equal to their stills (so the stills in `public/pictures` and `public/pictures/left` change with them), 24 pictures a second, same lengths, flashes under 25%, the same speed and memory as now.
Don't start new repairs beyond this list. If you notice something else, write it down.

You may change the same files as in the first brief. Delete nothing, install nothing, commit nothing, publish nothing. The Mac has 8 GB and little storage: write raw pictures with PNG compression 6 (a quarter of the size, the same pixels), one heavy job at a time through `lockf -k ../lab/.heavy`.

## Finish line
- `npx tsc --noEmit` and `npx vitest run` pass.
- `studio/REPAIR.md`: a new part "Second pass", each point done, partly or left, with a before and an after picture.
- One sheet, `studio/look/repair/scarf-everywhere.jpg`: the scarf enlarged from every shot on both sides, next to the approved drawing. Look at it and ask whether one hand drew them all.
- You have looked at every changed picture at full size. Then a short honest report.
