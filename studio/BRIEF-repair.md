# Astra: one runner, one scarf, no broken pictures

Twelve independent reviewers looked at every picture of the game, one by one. The founder loves the scenes and the cuts, so nothing gets a new idea here. What is wrong is craft: the same person isn't drawn the same way twice, and in many single pictures something is cut, stretched or melted. The founder wants the next pass to be perfect, and the demo video is filmed from the result.

What the founder asked for:
- The scarf flows in the wind, tied to the runner's right arm, and never covers the face.
- It is on the right arm in every picture, also when the runner falls.

## The one rule
**Band, knot and cloth are on the runner's own RIGHT upper arm in every picture, on both sides of the game.** From behind that is the right of the picture, from the front the left. `public/pictures/ready.webp`, `reset.webp` and `alone.webp` show it from behind as it should be, `comeback.webp` from the front. The game turns the whole picture over for LEFT (`src/screen/beats.ts`, `flip`), so for LEFT the picture that is turned over must carry it on the other arm.

**One cloth.** It starts in a knot on the band, keeps its length and its width, and has torn ends that stay attached. A wave runs from the knot to the tips, slow and large, with the tips a little late. It is one orange (the cloth of `ready.webp`), with ink edges, so it reads on black, on grey and on the orange sky. Never across the runner's face or the giant's. The reviewers' best advice: stop bending flat pictures of a scarf. Take the cloth out of every cut-out and make it one ribbon of its own with a spine, pinned to the band, and use it in the opening and in the films.

## Already repaired today, so leave it
Leg and boots in the opening, the runner's eye, the hood's outline, the dots on white, the side of the cloth in the right tower flight, the order of the title's strokes, two giants in the torn paper, the giant's fingers in the opening, stones that looked like eyes, birds, clouds with straight edges, holes in the hand's shadow; in the endings the hand on the knee, the planted hands and boots, the brown face, the sparks' direction; words that touched the scarf; the change of the giant when LEFT is turned over; the edge line in the new round. The line numbers in the reports are from before this.

## The work, in this order
Finish and check each part before the next, so the game is whole whenever your limit runs out. Each part names the reports with places, pictures, causes and crops. Reports: `../docs/frame-study-*.md`, `../docs/frame-swarm/*.md`. Crops: `../lab/pages/shots/frames/`.

**1. The runner who waits (seven screens).** `public/pictures/platform.webp` and `public/alive/stage.webp` have the scarf on the left arm: rule, picks again, secret, face-off, paused, and the still under the opening. `ready.webp` is the same crouch with the scarf right. Bring that runner in at the same place and size, so the change into the leap no longer jumps (`frame-study-living.md` faults 6 and 7, about 53 pixels). Then the wind in `src/alive/arena-paint.js` (`tail`) belongs to the new cloth: still at the knot, widest at the tips.

**2. The opening's runner.** `public/opening/crouch.webp` and `tails.webp` come from the wrong drawing: a coloured patch as a band, a hand without thumb, a boot without toe, a square cut in the other sleeve, crumbs, a see-through thigh, and a cloth that begins behind the hood, 66 to 249 pixels from the band. Cut him out again from the runner of part 1, without cloth, and tie the new ribbon to his band in 3D, so no camera can part them. It stays below the giant's chin at the hit (pictures 237 to 254) and out of the runner's face. The cloth at the edge of the two tower flights is the same ribbon. (`frame-study-opening.md` 1, 3 to 6, 9 to 11.)

**3. The leap, for both sides, rendered once.** Sources: `../lab/hit-c/src`, `../lab/hit-fall/src`, the grading in `studio/look/inspection/grade.py`. Fix the cut-outs and the scripts, then render again: all six films for RIGHT, and a second set for LEFT with the scarf on the other arm, which the game then turns over. The same goes for `ready`, `ready-late` and the six `last-*` stills. Put the LEFT set in `public/films/left/` and `public/pictures/left/` under the same names and connect it (`src/screen/films.ts`, `src/screen/scenes.ts`, `src/alive/arena.js`, `src/alive/finale.js`). Worst first (`frame-study-leaps.md`, `leap-safe.md`, `leap-fall.md`):
   - the falling runner from picture 60: scarf on the wrong arm, hollow, nearly invisible; the boot turns into a flipper and a spike; the fist tears; he seems to hold the giant's thumb
   - the landing: cloth out of his neck, coat in loose pieces, coloured blocks on the front leg, one foot missing, the hand slides away from its own paint
   - the hit, pictures 48 to 51: a lump without a face; the scarf should be the brightest shape
   - the breaking face in all four endings: stair edges, dotted lines, one double face, a piece that falls in late, the second eye in the truth ending
   - the giant without hair at 61 to 69, smoke that breaks into black blocks at 103, stones that jump, smoke and roofs with ruler edges
   - the back leg that grows, white bars that jump about, the fist with cut-off fingers
   Same length, 24 pictures a second, same first and last pictures as their stills. **safe and fall are identical up to picture 47 on each side**, or people could read the answer early. If the LEFT set doesn't fit in your limit, finish RIGHT completely and say so.

**4. The spirit who says LEFT.** The runner is his own layer in `src/alive/spirit.js` (`witness`). Turn him back when the scene is turned over. First close the grey hole behind him in `wraith.webp`, take the second pair of boots out of `hollow.webp` and cut `witness.webp` clean, or the turned runner shows them. The still (`alone`, `alone-same`) needs a LEFT version. (`living-play.md` 8, 9, 23.)

**5. The two tower flights.** Seen from close up, the small drawings melt: walls flow like wax, the roof is a hill, the front edge smears, hut and railings bend and blink. Build each tower as a real box with straight walls, sharp ink edges and a flat roof with the same cracks and stones as in the wide pictures. The flight, its timing and its last frame stay. (`opening-3-towers.md`.)

**6. Drawings with a hole in them.** The picking hand: a forearm, skin that runs on from palm to finger, no pale block (`living-play.md` 3, 4). The new round: drawn clouds where the towers were painted out of `rise.webp` (5). The forehead and sky above the giant in the opening and the platform's underside (`frame-study-opening.md` 16, 22). The spirit's blink with a curved lid (`living-play.md` 17). `comeback.webp`: the black glove with three orange marks on the right hand, like in `win` and `end`. `win.webp`: the band in the colour of its own tails.

## What is settled
- Characters, story, ink look with its one orange, fonts, words, the six cuts and their timing. `src/shared/reveal.ts` and `src/opening/cues.ts` stay, because the sound hangs on them.
- Nobody may read the answer early. LEFT and RIGHT get the same treatment.
- Flashes: under 25% of the picture (`../lab/pages/flash.mjs`; the opening is at 15% now, the films at 21%).
- 60 pictures a second at 1920x1080 and never under 30, `?calm` stays still, one canvas per module, no new library. Nothing that looks like hanging or self-harm.

## How to look
- `lockf -k ../lab/.heavy env PROFILE=-frames node ../lab/pages/frames.mjs 2.8 5.2` draws every picture of the opening between two seconds, with sheets of twelve, in `../lab/pages/shots/frames/opening/`.
- `lockf -k ../lab/.heavy env PROFILE=-shots node ../lab/pages/look.mjs 1920x1080 "film:09-person-left>12b-leap-left@6000"` films the real big screen. Views: `../lab/pages/views.mjs`.
- Look at single pictures at full size, not only at sheets. Most of these faults last one to ten pictures, and that is how they got through before.

You run in WebStorm with full permissions from the founder. You may change `src/alive`, `src/opening`, `src/screen/films.ts`, `src/screen/scenes.ts`, `src/shared/pictures.ts`, `src/shared/world.ts` (the list of films), the drawings and films in `public`, and work in `../lab/hit-c` and `../lab/hit-fall`. Leave `src/game`, `src/server`, `src/host`, `src/phone`, `src/living` alone. Delete nothing (move to `studio/look/old`), install nothing, commit nothing, publish nothing, and don't run `npx vite build` or stop the servers on 8787 and 5188. The Mac has 8 GB: one heavy job at a time, through the `lockf` line above.

## Finish line
- `npx tsc --noEmit` and `npx vitest run` pass.
- `studio/REPAIR.md`: a table of every moment in which the runner is seen, on both sides, with the arm the scarf is on. Every row says right. Then each part: done, partly or left, with a before and an after picture.
- Go through every picture of the parts you changed once more at full size, and repair what you find, until a pass finds nothing. Then a short honest report: best change first, and what is still weak.
