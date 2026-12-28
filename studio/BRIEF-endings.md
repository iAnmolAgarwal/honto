# Astra: the last still screens of black ink

The founder has seen all your living scenes and cuts live and approved them. These are the screens that still freeze. When they live too, black ink is complete. It is prototypes 04 and 05 of your plan (`../docs/astra-check-motion.md`). Black ink only.

Read first: `../docs/feedback-28-dec.md`, `../docs/astra-check-motion.md` (rows 12 to 28), your own modules in `src/alive/` and `src/alive/alive.ts`, which shows how the game uses them. How each screen looks today, with its words: `../lab/pages/shots/real-game/*.jpg` and `../lab/pages/shots/screen-*/`.

## What to build: one module, `src/alive/finale.js`
`create(canvas, options)` returns `{ ready, start, stop, seek(seconds), dispose }` and the acts below, like your other modules (`import * as T from 'three'`, `options.url`, `options.fallback`, quality steps, calm handled by the game). It is one module with one canvas on purpose: the game keeps six of your scenes ready at the same time, and a phone has little memory. Load the pictures of an act when `prepare(act)` is called or, at the latest, when it starts, and let go of those of the act before.

**A. After the leap.** The film stops on its last picture, and that picture then stays for 10 to 60 seconds behind the result and the leaderboard. This is the most frozen moment of the game, and it comes every round.
- `after(ending)`, with `'lie-caught' | 'truth-believed' | 'lie-believed' | 'truth-doubted'`. Its first frame is exactly the film's last picture: `public/pictures/last-safe-lie.webp`, `last-safe-truth.webp`, `last-fall-lie.webp`, `last-fall-truth.webp`. Report the difference: it has to be invisible. Then it slowly comes to life over about half a second.
- A lie: the fury breathes hard, the jaw works, the eyes burn, the hand trembles in its strain, paint or rubble settles. The truth: the calm face breathes, colour creeps on through the cracks, ash and cloth sink. The runner lives in all four: chest, scarf, getting up from the knee a little; in the fall it hangs in the air and keeps sinking slowly without ever leaving.
- The game mirrors the whole scene for a leap to the left. Nothing may look wrong when mirrored.

**B. The endings.** From the drawings comeback.webp, win.webp and end.webp.
- `comeback()`: the runner lifts the head, the eyes light up inside the hood, the scarf catches the wind. `lastFall()`, for "No more falls": the fist clenches, the shoulders tighten.
- `cameBack()`: the runner straightens, the scarf lifts.
- `win()`: colour races out of the coat and across the sky, the giant bows. `legend()`: the same, larger, and the colour fills the sky once. This is what people film with their phones.
- `end()`: the giant retreats into the cloud, the coat moves in the wind, the moon behind.
- Each one has an entrance of about one second and then lives for a minute without a visible loop.

## Rules
Words, score, leaderboard and QR code lie on top and stay readable: calm and dark behind them. The bottom strip is covered (7.6% high). 60 pictures a second at 1920x1080, never under 30. No area flashes more than three times a second, and no white flash, also when the colour bursts out. New pictures under 4 MB together, at most 8 generated ones. No holes, doubled outlines, stretched skin.
You run inside WebStorm (JetBrains Air) with full permissions given by the founder. Write only in this project: the module and its types (`finale.d.ts`), pictures in `public/alive/`, a test page `studio/finale.html?act=...`, notes. Don't touch other files in `src/`. Delete nothing (move to `studio/look/old`), install nothing, publish nothing.

## Seeing your work
The helper photographs your pages: write `studio/look/want.json`, for example `{"id":"a1","path":"finale.html","query":"?act=win","times":[0,0.4,1,6],"size":[1920,1080]}`, and wait for `studio/look/a1.json`. The page sets `window.honto = { ready, seek }`. `"clip":[x,y,w,h]` takes a part at full size, `"live":8` runs the page and reports speed and flashes. It was broken while you built the hand and works again. The hand came out upside down because of that, so look at a real picture early.

Look closely, fix what looks worst, stop when a pass finds nothing worth fixing. Finish with `studio/NOTES-finale.md` (under 350 words) and a short honest report.
