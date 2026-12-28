# Runner repair

Local comparisons are under `studio/look/`. Each arm below is the runner's own, after the screen transform. The columns record the intended attachment in black ink. A shared shot plays the same way for either choice. The eye close-up and edge flybys show only part of the runner.

| Moment | RIGHT | LEFT |
| --- | --- | --- |
| Opening fallback, rule, search, secret, face-off, pause | right | right |
| Opening eye and hood, platform, giant, title and arena | right | right |
| Tower flybys (cloth only) | right | right |
| Full and short wind-up | right | right |
| Launch, approach, impact | right | right |
| Safe landing and both safe verdicts | right | right |
| Fall and both fall verdicts | right | right |
| Spirit, both eye positions | right | right |
| Still-only jump and verdicts | right | right |
| Next player on the hand | right | right |
| New round | right | right |
| Comeback, last chance, came back | right | right |
| Win, legend, end | right | right |

## Parts

1. **Done.** Waiting and full wind-up use the same lower plate. The short wind-up already starts lower in the film, so the ink wipe masks its change of pose. The wind moves orange fibres independently of the rail. Checked the rule, search, secret, both claims, pause and transition. Before `old/repair/pre/09-person-left@1650.jpg`, after `repair/one-final/09-person-left@1100.jpg`.
   Follow-up raised the tips over the railing and pulled the hand away from RIGHT. See `repair/resume/09-person-left@1450.jpg`.
2. **Done.** Restored the runner from the leap texture and used one fixed-length spine with a torn tip and binding on the right sleeve vertex. The same mesh flies along the edge of both towers. Checked the 302 full-resolution frames from 65 to 366 with a pixel scan and inspected selected frames and crops, including the hit after the memory changes. Before `../lab/pages/shots/frames/opening/f240.jpg` (from project root), after `repair/resume/f240.jpg`.
3. **Partly.** Both six-film sets were rendered from one Blender performance. The fall carries complete hands and boots, the opening between the fist and hood stays clear, and the stones keep their trajectories. The sleeve attachment comes from the deformed mesh and projects separately for the two directions. Smoke rows have distinct depths. The held fall moves as one continuous surface to avoid leaving the old cut-out behind. The plate boundaries are smoothed and the truth face uses the closed eyes. I kept the original shot order and clocks. The very small far arm in profile and the landing's foot behind the planted hand are still less distinct than the close views. Before `old/repair/films/fall.mp4` at frame 70 and `old/repair/pictures/last-safe.webp`, after `repair/render/work/right/fall/070.jpg`, `repair/render/work/left/fall/070.jpg` and `repair/render/work/right/safe/107.jpg`. The LEFT masters are shown before the game's mirror.

   **Offline packaging still needs a change beyond this brief's file list.** The `inFolder('films')` call in `vite.config.ts` lists the directory itself, then tries to hash it as a file. The build needs to enumerate files recursively (including `films/left/*.mp4`) and skip directory entries. The browser checks use the live source server. I did not run a production build.
4. **Done.** The witness turns around his boots after deformation. Cleaned the limb edges and empty roof, restored ink texture behind the coat and generated both LEFT stills from the moving rig. Checked four moving views and both LEFT calm poses (zero animations). Before `repair/four-before/11c-spirit-L-eyesR@1200.jpg`, after `repair/four/11c-spirit-L-eyesR@1200.jpg` and `repair/four/calm-11c-spirit-L-eyesR.jpg`.
5. **Done.** Two flight models share a box construction, with upright walls, ink fascia, equipment and rail panels, a flat textured deck and faceted stones. The camera, cuts, warm-up and last wide picture stay the same. The hut and mast use standing cutouts. I scanned 101 rendered frames at 1920×1080 and checked selected crops. Before `repair/two-final/f140.jpg` and `repair/two-final/f184.jpg`, after `repair/five-box/f140.jpg` and `repair/five-box/f184.jpg`.
6. **Partly.** Extended the picking wrist with skin from the palm, blended the joints, replaced the rectangular fill and reduced the thumb turn. Rebuilt the new-round clouds from layered smoke. The platform now breaks into shadow below and the giant fades into storm along the cropped edges. The blink uses a curved ink lash over a moving skin sample. The kneeling runner wears a marked glove and the victory band uses the deeper tail colour. A small spur at the ring finger during the tight curl remains under review.

   Before and after comparisons

   | Detail | Before | After |
   | --- | --- | --- |
   | Palm and wrist | `repair/six-before/06-picking@1690.jpg` | `repair/six-final/06-picking@2240.jpg` |
   | Clouds | `repair/six-before/18-new-round@350.jpg` | `repair/six/18-new-round@350.jpg` |
   | Platform and forehead | `repair/two-final/f215.jpg`, `repair/two-final/f253.jpg` | `repair/six-storm/f215.jpg`, `repair/six-storm/f253.jpg` |
   | Glove and band | `old/repair/pictures/comeback.webp`, `old/repair/pictures/win.webp` | `repair/six/19-comeback@2200.jpg`, `repair/six/20-win@2300.jpg` |
   | Eyelids | `../lab/pages/shots/frames/swarm/living-play/spirit-blink-f18-f19-f20.jpg` from the project root | `repair/six/11-spirit-R-eyesL@3200.jpg` |

## Verification

- Flash window (25% limit) measured 17% in the opening and 15%, 14%, 16%, 16% for the four verdict paths. See `repair/flashink.log`.
- The first and second openings rendered at 1920×1080. When called without warning during teardown, the still was up for the first two samples before the film returned. See `repair/opening-again.log`.
- The build integration change is prepared separately at `repair/offline.patch`. It passes `git apply --check` and has not been applied.
