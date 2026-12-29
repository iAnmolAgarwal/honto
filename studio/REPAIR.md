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

## Second pass

[Scarf in every shot, beside the approved platform drawing](look/repair/scarf-everywhere.jpg). The columns show the direction seen by the audience, with LEFT mirrored for display. Both movies use the runner’s own right arm. The opening shots are common to both choices.

| Point | Result | Before and after |
| --- | --- | --- |
| 1. Torn cloth | Done. The opening shader gathers at the painted band. Irregular cuts end inside the mesh. The films use a curved wrap with tapering strokes and three separate points. The old sphere and polygon knot are gone. The platform drawing, timing, wind and cloth length are unchanged. | [Opening](look/repair/second/knot.jpg) · [Leap](look/repair/second/stream.jpg) |
| 2. Placement | Done. The hood occludes the near edge of the wrap on the left landing and safe verdicts. The close fall uses a narrower wrap farther up the sleeve. Both leaps stream below the nose and mouth. | [Hood](look/repair/second/hood.jpg) · [Giant](look/repair/second/stream.jpg) |
| 3. Orange sky | Done. The unpainted background determines where a three-pixel paper edge appears. It stops on the runner, ink and stones. | [Held fall](look/repair/second/sky.jpg) |
| 4. Breaking faces | Done. The eye on the breaking side loses its glow at the crack. The pieces fan outward with staggered starts. Lie fragments retire before they can re-enter at the end. The calm face and its final pose are unchanged. | [Truth](look/repair/second/truth.jpg) · [Lie](look/repair/second/lie.jpg) |
| 5. Landing and held fall | Done. Feathered the three background smoke plates, cleaned the coat, widened the space between falling stones and removed the stone painted into the background. The arms now update every held frame with 46% of the old swing. | [Coat and smoke](look/repair/second/coat.jpg) · [Sky and hand](look/repair/second/sky.jpg) |
| 6. Opening arm | Done. Rounded the sleeve, removed the chips and vertical seam and extended the dark forearm behind the coat. Checked the silhouette against the bright sky. | [Elbow](look/repair/second/elbow.jpg) |

### Review

The scarf reads most clearly against the orange sky. The opening and the platform now share a pinched gathering, a dark crease and torn points. The moving edges are still cleaner and more evenly spaced than the dry brush in the approved still. The opening and the rule scene have different framing. I kept the founder’s camera work and the approved rule picture.

The second pass uses the retained Blender project under `look/repair/render`. The sleeve patch is in `look/repair/sleeve.cjs`. The earlier films, stills and opening source are under `look/old/repair2`. The active film and tower camera files are unchanged.

### Checks

- TypeScript passed. Vitest passed all 204 tests in 21 files. See `look/repair/second-tests.log`.
- All 12 installed films decoded at 1920 × 1080, 24 fps. Each leap has 108 pictures and each verdict has 32. The 48 shared decoded frames matched exactly on each side. The 16 WebP stills were taken from decoded frames. Mean absolute differences from the frames ranged from 0.89 to 1.53 on the 0–255 scale after WebP encoding. See `look/repair/second-movies.log`.
- The live browser flash test measured 15% for the opening and 14%, 13%, 16% and 15% for the four rounds. All five passed the 25% web-rule window. See `look/repair/second-flash.log` for the separate brightness-change diagnostic.
- Reviewed native-resolution crops from the 319 opening pictures from f066 to f384 and the arm in all 688 decoded film pictures, including both copies of the common lead-in. Inspected the eye through each truth verdict and the last ten pictures of both lies. The automatic checks covered the complete frames. The visual review concentrated on the changed areas, not every background pixel. Crops and comparisons are in `look/repair/second`.

### Local production files

The full-size raw pass is in `look/repair/render/work/f`. In the render folder, `src/land.py` prepares the coat and smoke, `src/sky.cjs` clears the painted stone, and `verdicts.sh` prepares the dark-eye texture and renders the changed verdict sections. The final Blender ranges were `safe:78-107 fall:85-107 safe-truth:0-31 safe-lie:0-31 fall-truth:0-31 fall-lie:0-31` through `batch.sh`. The other raw shots were reused. `src/compress.py` writes PNG level 6 after checking the decoded pixels. `finish.sh` grades both, safe, fall and the four verdicts in that order, using the existing hit-fall environment for PY. `encode.sh` joins the common lead-in and makes the stills. The final left and right fall updates used the same encoder in `fall-only.sh`. `src/inspect2.py`, `src/opencheck.py` and `src/proof.py` produce the comparison material. From the game root, `studio/look/repair/verify-second.sh` copies the finished assets and checks the installed versions.

The 1920 × 1080 live performance run reported 60 fps, a 17 ms longest gap and zero late frames in both the opening and the right leap. Peak sampled graphics and page memory were 1,006 MB and 523 MB across the run, compared with 1,043 MB and 534 MB in the previous log. These are single runs on this machine. See `look/repair/second-weigh.log`. The raw frame folder went from 2.3 GB to 627 MB after lossless compression.
