# Ink booth inspection

I watched the live screen with its words and cuts at 1920×1080, then played solo at 375×667. I judged the first glance at booth distance by shrinking each frame, then checked the full frame for collisions. Pictures below live in studio/look/inspection, with the original run in before/ and the second pass in after/.

## Ranked pass

1. **Every leap, especially the fist.** Four frames turn the whole sky white. The rush and shattering stone alternate light and dark even outside that beat. Very high lift across ten rounds, high risk to sync and fairness. Print the hit in orange on black, control the moving highlights and preserve the holds exactly.
2. **Opening.** Repeated cuts and speed lines swamp the runner, worst around 4.9 and 10 seconds. High lift, medium risk to the momentum. Restrain highlights through the fast beats while preserving the final reveal.
3. **Face-off.** The flat colour swatch looks like a UI control and the claim appears fully formed. High lift on every decision, medium risk to long names and phones. Make the swatch a signed ink panel and give the dialogue a single delivery from the speaker.
4. **Perfect score.** Once the burst clears, the tableau loses its distinction from an ordinary win. High lift for a rare achievement, low risk if the difference lives behind the figure. Leave a permanent sunburst in the sky.
5. **Rule, search, secret and pause.** The centred headline crosses the eyes. Medium lift, low risk. Use the negative space above the hood.

## What changed

For each row, open the same named file under both `studio/look/inspection/before/` and `studio/look/inspection/after/`. These are local review pictures. The films they came from are backed up in `studio/look/old/inspection/`.

| Rank | Decision and result | Before and after filenames |
| --- | --- | --- |
| 1 | **Fixed.** The fist and speed lines print orange on black for the same four frames. The approaching rush, rubble and drop lose some brightness. The orange scarf still leads the eye. | `13-lie-caught-R@1430.jpg`, `15-lie-believed-L@1450.jpg`, `13-lie-caught-R@2400.jpg` |
| 2 | **Fixed.** The cloth now takes its colour from the scarf. Exposure dips through the whips and giant rise, then returns on the holds. Brush impacts move the lettering less. Calm shots use fixed poses. | `sheet-04-opening.jpg` |
| 3 | **Fixed.** The coloured name sits on a slanted panel with an uneven pen border and screen tone. The balloon has a second pen stroke, follows the card edge or spirit mouth, and opens from that side once in 240 ms. The eyes remain the sole distinction between spirit hints. | `09-person-left@180.jpg`, `09-person-left@1500.jpg`, `09b-person-right-long@1150.jpg`, `11-spirit-R-eyesL@950.jpg`, `11c-spirit-L-eyesR@950.jpg`, `17b-choose-long@500.jpg`, `solo/3-04-phone-face-off.jpg` |
| 4 | **Fixed.** Ten orange rays stay in the sky behind the hood. Gold panels keep 10/10 and LEGEND distinct even in the still fallback. The regular win keeps its black panels. | `21-legend@680.jpg`, `21-legend@4300.jpg`, `20-win@4250.jpg`. Also checked `after/21-legend@11000.jpg`. |
| 5 | **Fixed.** The eyes read first and the words sit between chin and hood. The rule needs a smaller headline to fit all three lines. Portrait keeps its separate text area. | `05-rule@1200.jpg`, `07-searching@600.jpg`, `08-secret@850.jpg`, `25-paused@1300.jpg` |

## Rest of the run

| Moment | Decision | Lift and risk |
| --- | --- | --- |
| Title, lobby | **Not worth it.** The crowd builds toward the face and the QR has a quiet corner. More motion would compete with scanning. | Low lift, high risk |
| Hand and picked name | **Not worth it.** The hand directs attention to the colour and name when the spin stops. A second emphasis would delay the secret. | Low lift, medium risk |
| Lie caught, truth believed, lie believed, truth doubted | **Left** the verdicts and T2 timing alone. On both sides the choice reads before the verdict, the figure stays visible and the board follows the action. | Low lift, high risk to sound and continuity |
| Board, new round, next player | **Left** the score strip and list intact. The long-name case fits, the count is easy to find at small scale and the handover has one clear destination. | Low lift, medium risk |
| Comeback, no more falls, came back, end | **Not worth it.** The tension comes from the grip and the change in pose. Extra movement would distract from the last chance and tire on repetition. | Low lift, medium risk |
| Solo and phone | **Left** controls, copy and timing intact. Checked the shared balloon on /phone.html at 375×667, including the longest sample name. Played all ten solo rounds with the accelerated test clock and reached the score. Reduced motion reported zero running animations. | Low lift, high risk to touch targets |

Review sheets include `before/start.jpg`, `before/safeGame.jpg`, `before/fallGame.jpg`, `before/endGame.jpg` and `before/mobile.jpg`. Small-frame review approximates distance. I did not test on a physical booth screen.

## Checks

- Both H.264 clips are still 1920×1080, 108 frames, 24 fps, 4.500 s. Decoded frame hashes including timestamps matched the originals for frames 0–27 and the entire final holds (safe from 78, fall from 85). The two files match each other through frame 47. The reveal clock, sound plan and verdict clips are unchanged.
- The project's live flash helper reported worst windows of 16% for the opening (originally 98%), 13% for lie caught (originally 68%), 15% for truth believed, 21% for lie believed and 19% for truth doubted. All five samples fell below its 25% web-rule line. The lab's stricter count of individual brightness changes still reached 56–73% in the rounds and 71% in the opening. These are sampled measurements, not a certification.
- At 1920×1080 without screen recording, browser animation callbacks averaged 60/s for opening and both face-offs, 59.9/s in the fall and 58.9/s at legend. The lowest rolling second in these samples was 56. This measures browser pacing, not distinct film frames or a guarantee on booth hardware. With `?calm`, the opening, both speakers and legend reported no running DOM animations.
- Final transition check found that the short brush wipe could swallow the entrance. After the secret, the balloon now waits 270 ms before opening on either side. See `after/sheet-08-secret-to-09-person-left.jpg` and `after/sheet-08-secret-to-09b-person-right-long.jpg`.
- `npx tsc --noEmit` passed. `npx vitest run` passed all 179 tests in 20 files, including 1,500 simulated solo games with four seconds per choice and a ceiling of 178 seconds.

## Next check

I would run the game on the actual booth display, watch from ten metres in venue light and measure the remaining rapid detail in the falling city. That is the narrowest flash margin and the place where more darkening would cost the most clarity.
