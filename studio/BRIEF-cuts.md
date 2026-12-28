# Astra: the cuts between screens

The founder chose cut T2 and wants every transition to feel like anime. You answered that T2 should be our signature and wrote the plan: `../docs/astra-check-cuts.md`. Today every change of screen in the game is a plain cut. Build your plan. Black ink first and only; leave room for other colours of ink.

## What is there
- `src/opening/transitions.js`: T1 to T5 as shaders between two flat pictures. The opening uses them, so leave that file as it is.
- `src/screen/changes.ts`: the one place where the big screen and the one-player page change view. A `Transition` is `{ ms, draw(at, { from, to, over }) }`: `at` runs from 0 to 1, `from` and `to` are whole views (a canvas, a film or a drawing at the back, real HTML words in front), and `over` is an empty layer on top. Tests: `src/screen/changes.test.ts`.
- `src/screen/scenes.ts`: the names of the scenes. The living scenes are `src/alive/`.

The words are HTML, so a shader can't photograph a view. Find the way that looks best and stays fast: for example a canvas with wet ink in `over` that covers the change, plus a mask on `to` that follows the same brush edge.

## What to build
- `src/screen/cuts.ts` (or `.js` with types), which gives one `Transition` or none for a pair of scenes, `cutFor(from, to)`, following your table: Title to Lobby T2, Lobby to Opening T5, Opening to Rule T2, Rule to Searching or Picking T1, Secret to Face-off T2 short, crowd result to New round T2 short, Comeback and No more falls T4, Win T5, Came back T3, the End and Next player T2, everything else none.
- One player at home gets the same cuts, but nothing longer than 0.35 s inside a round: a round is short there.
- T2 is the signature: three wet strokes for big moments, one broad stroke of eight frames for the repeated ones. Bristles and angle vary a little each time, from a seed. It must feel painted: wet edge, dry bristles at the end of the stroke, a little spatter.
- A test page `studio/cuts.html?cut=T2&at=...` on real pictures of the game, with `window.honto = { ready, seek }`. The helper and its rules are the same as in `studio/BRIEF-lobby-hand.md`.

## Rules
- A cut never gives an answer away: direction, colour and length never depend on the lie, the choice or the result.
- No area flashes more than three times a second, no white flash. `?calm` and less motion keep the soft dissolve that is there.
- The new view can be used from the first moment: buttons and clocks don't wait for a cut. A new view during a cut ends it at once; `changes.ts` does that already.
- 60 pictures a second at 1920x1080 with a living scene underneath, and on a phone 375 points wide.
- Don't touch other files in `src/`. If `changes.ts` needs a change, write what and why at the end; the main session does it.
- Never delete files: move them to studio/look/old.

Look at frames 0.04 s apart at full size, fix what looks worst, stop when a pass finds nothing worth fixing. You are running inside WebStorm (JetBrains Air), and the founder has given you full permissions there. Write only inside this project, delete nothing, install nothing, publish nothing. When your files are done, use WebStorm's own inspections on them (`air-ide`) and fix what is real; report what they found, because we have to describe honestly how we used JetBrains tools. Finish with studio/NOTES-cuts.md (under 250 words) and a short honest report.
