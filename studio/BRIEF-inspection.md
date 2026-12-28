# Astra: inspect the whole game, then make it better

The founder has seen all your scenes and asks you to inspect the whole game and make the improvements you propose, the speech bubble included. So this time you choose the work. Your endings are in the game and look great there. Everything in black ink now lives; what nobody has done yet is look at the whole game as one experience, the way a crowd at a loud booth and the person on the stage see it.

## First inspect
See the real big screen, words and cuts included. From the project's folder:
- `lockf -k ../lab/.heavy env PROFILE=-shots node ../lab/pages/look.mjs 1920x1080 09-person-left@2500 20-win@600@4000` keeps pictures at those milliseconds.
- `... look.mjs 1920x1080 "film:09-person-left>12-leap-right@6000"` films the change from one view to the next and what follows, and makes a sheet of 24 pictures. It prints where. All views: `../lab/pages/views.mjs`, `export const screen`.
- It shows the code as it is right now, from the server on port 5188. No build needed. Keep each call under about a minute.
- `../lab/pages/flash.mjs` measures flashes; your studio helper still works. The one-player page is `http://127.0.0.1:5188/` (`../lab/pages/solo.mjs` plays it).
Go through a whole game in order: title, lobby, opening, rule, the hand, the secret, the face-off with a person and with a spirit, the leap in all four endings on both sides, the board, comeback, no more falls, win, legend, came back, the end, next player, pause. Look at 1920x1080, then at 375x667 for the one-player page.

Write what you find in `studio/INSPECTION.md`: for each point the moment, what is weak, the fix, how much it lifts the experience and how much it risks. Rank it. Ask of every moment: is it tense, is it clear in one second from ten metres away, does it feel like anime, does the eye land where it should, does it still look good after the hundredth round?

## Then build, best first
Finish and check each fix before you begin the next, because your limit may run out in between. Stop when a pass finds nothing worth fixing.

What we already know, for you to judge:
- **The speech bubble.** It has just changed from "LEFT" to "LEFT is safe" (`src/shared/bubble.ts`, `bubble.css`, `.speech` in `src/screen/stage.css`). The founder wants a real manga bubble that clearly belongs to the speaker. The person isn't in the picture, so today the tail points at a flat coloured name card. That card is the plainest thing on the screen. Make both feel drawn, and let the bubble arrive like speech.
- After four seconds a legend looks the same as a win. Ten out of ten is the rarest thing in the game.
- The opening and the films of the leap flash more than the safety rule allows (WCAG 2.3.1: over three flashes a second in a quarter of the picture): the opening on 98% of it, the films on 60 to 85%. Soften them without losing the punch, if you can: the opening is code (`src/opening/`), the films are in `public/films/` (keep the length, the pictures per second and the first and last pictures, because the game hangs on them). If a film can't be softened well, leave it and say so.

## What is settled
- The characters, the drawings, the story, the ink look with its one orange, the fonts, and what the words say. T2 is the main cut. The founder loves the scenes, so lift them, don't replace them.
- The words, bubble, score, QR code and leaderboard stay readable and never cover a face or the runner.
- Nobody may read the answer early: both leaps are the same until the hit, the two spirits differ only in the eyes, and LEFT and RIGHT get the same treatment.
- When things happen in a reveal (`src/shared/reveal.ts`), because the sound hangs on it. One player finishes a game in under three minutes.
- 60 pictures a second at 1920x1080 and never under 30, `?calm` and less motion stay still, one canvas per module, no new library.
- Nothing that looks like hanging or self-harm. No white flashes.

You may change `src/screen`, `src/alive`, `src/opening`, `src/shared/bubble.*`, `src/shared/pictures.ts`, `src/solo` and their styles and pictures. Leave `src/game`, `src/server`, `src/host`, `src/phone` and the lantern and storm worlds (`src/living`, `src/shared/worlds.*`) as they are; the bubble is shared with the phones, so look at `/phone.html` once after changing it. You run in WebStorm with full permissions from the founder. Work only in this project, delete nothing (move to `studio/look/old`), install nothing, commit nothing, publish nothing, and don't run `npx vite build` or stop the servers on 8787 and 5188.

## Finish line
`npx tsc --noEmit` and `npx vitest run` pass. `studio/INSPECTION.md` says for each point: fixed, left, or not worth it, with the names of a before and an after picture for each fix. Then a short honest report, best change first, and what you'd do next with more time.
