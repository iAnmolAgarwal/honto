# Astra's next two living scenes: the lobby and the hand

You are the animation and real-time 3D director of our booth game, and you built its living title, arena and spirit. The founder likes the join screen and asked for the rest. This is prototype 03 of your plan (../docs/astra-check-motion.md). Black ink only: the other two worlds wait until black ink is finished.

Read first: ../docs/feedback-28-dec.md, ../lab/study-motion/motion-study.md, and your own finished modules in ../lab/title3d and ../lab/arena3d with their NOTES.md. Reuse their engine: gas, projection, timing, quality steps, calm mode. The copies that run in the game are `src/alive/title.js`, `arena.js` and `spirit.js`, with `gas.js` (its `lean` is 0 for a flame that rises straight); start from those. `src/alive/alive.ts` shows how the game uses a module.

## Where you work
Inside this project now, with write access only here. Modules go into `src/alive/` (`import * as T from 'three'`, no copy of the library). New pictures go into `public/alive/`. Test pages go into `studio/` and are served, together with the game's own files, at http://127.0.0.1:5188/studio/<page>.html. Don't change any other file: somebody else is working in `src/` at the same time.
Every module: `create(canvas, options)` returns `{ ready, start, stop, seek(seconds), dispose }` and the acts below. Pictures are loaded with `options.url('name.webp')`, or from `/pictures/` and `/alive/` on your test page. `options.fallback()` is called once when WebGL fails or stays under 17 pictures a second at the smallest size; then the game shows the still drawing.

## A. `lobby.js`: people come into the giant
The drawing is public/pictures/lobby.webp: we look along the giant's shoulder, its face at the right edge. The game writes "52 PEOPLE ARE INSIDE THE GIANT" at the bottom left (68% wide, 28% high) and the QR code at the bottom right. This is where people see that their phone did something, so every new person has to get a visible answer.
- `people(colours)`: one CSS colour per person, oldest first, called again with one more whenever somebody joins; up to 150 lights, of 900 people at most. Today they are small glowing dots in HTML, and they become yours: each is a tiny person in the crowd of bodies, holding or being a light of that colour.
- A new person: a light flies in from the QR code's side, lands on the shoulder, the bodies around it reach up and close over it, it climbs a little and settles, and the giant notices (eye, a slight turn, a breath). 1.2 seconds. Many at once are grouped, so nothing gets noisy, but each light still arrives.
- Waiting: the shoulder rises and sinks with a heavy breath, bodies climb and slip, lights glow gently out of step, hair and smoke move. The face stays two-faced.

## B. `hand.js`: the giant takes somebody
Drawings: public/pictures/pick.webp (an open palm with a tiny glowing person, face behind it) and public/pictures/next.webp (the palm holds the next runner). Cut-outs in ../lab/hit-c/tex and ../lab/hit-b/tex (hands, fist, glove).
- `search()`: up to 3 seconds in which names spin on the left. The hand comes out of the dark towards the lens, feels through the crowd of lights, almost takes one, moves on. Tension, no colour yet: only white lights.
- `take(colour)`: the name has stopped. The hand snaps shut around one light and turns, the fingers open one after another, and there stands a tiny person glowing in this colour, looking around. 0.25 s for the snap, about 1 s to open. It must end on the composition of pick.webp, because the name stands at the left (41% wide, from 14% to 60% of the height). Then it lives: the palm sinks with a breath, the light plays on the fingers and the face, the person moves. It may stay up for a minute.
- `raise(colour)`: the composition of next.webp. The palm lifts the next runner towards us, the coat catches the wind and takes this colour. Then it lives. The name stands at the top left, YOU PLAY NEXT at the bottom left (38% wide).
- The hand always has five fingers. This is one of your three signature moments: "The hand comes out of the screen."

## Rules for both
1920x1080 at 60 pictures a second, never under 30. No area flashes more than three times a second; the coloured lights never blink. New pictures under 4 MB together. The bottom strip (7.6% high) is covered in the hand scenes. `?calm` and less motion: the game shows the still drawing, you don't need to do anything. No holes, doubled outlines, stretched skin or visible loop. At most 8 generated pictures. Never delete files: move them to studio/look/old.

## Seeing your work
A helper outside your sandbox photographs your pages. Write studio/look/want.json, for example `{"id":"a1","path":"lobby.html","query":"?people=30","times":[0,2.5,6],"size":[1920,1080]}`, and wait for studio/look/a1.json. The pages set `window.honto = { ready, seek }`; use the query to choose the act (`hand.html?act=take&colour=%2344ccff`). "clip":[x,y,w,h] takes a part at full size, "live":8 runs the page freely and reports speed and flashes. Look closely and often, also at moments 0.1 s apart, fix what looks worst, and stop when a pass finds nothing worth fixing.

Stay inside your sandbox and never ask for permission to leave it: nobody may be there to answer. The main session runs WebStorm's inspections on your files afterwards.

Finish with studio/NOTES-lobby-hand.md (under 350 words) and a short honest report: what works, what you measured, what is still weak, one line on what held you back.
