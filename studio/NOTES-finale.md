# Black ink finale

[Legend](http://127.0.0.1:5188/studio/finale.html?act=legend) · [Mirrored fall](http://127.0.0.1:5188/studio/finale.html?act=truth-doubted&flip) · [Frame comparison](http://127.0.0.1:5188/studio/finale.html?check) · [Lifecycle check](http://127.0.0.1:5188/studio/finale.html?verify)

Use `prepare(act)` for the next drawing. It can decode while the previous scene plays. Call `after(ending)` on the last frame of the verdict, once per leap. The leaderboard keeps that performance running. The other acts are `comeback`, `lastFall`, `cameBack`, `win`, `legend` and `end`. Each begins at zero. Start resumes, stop freezes, seek takes seconds and pauses.

One renderer holds a projected relief mesh, a separately moving falling runner and folded particles. The detail mask separates the falling silhouette or fills the knee behind the closing fingers. Changing artwork releases the previous textures. No new picture files.

## Handoff

In Chrome at 1920×1080 the first frame matched every RGB channel of each decoded WebP. Compared directly to the final decoded MP4 frames, the mean absolute channel differences out of 255 were 2.031 for lie-caught, 2.021 for truth-believed, 2.139 for lie-believed and 2.099 for truth-doubted. Isolated differences reached 40. The WebPs preserve the composition but are separately compressed.

## Checks

The studio verified exact rewind after a 60-second seek for all ten acts, changing acts during decode, overlapping preparation and one fallback on forced WebGL failure. Use `&audit` to repeat the entrance during the helper’s flash recording.

All ten 1080p speed samples averaged 60.0–60.2 fps in desktop Chrome. The slowest interval in those active samples was 16.8 ms. The helper samples speed and records flashes separately. Restarting Win mid-hold produced seven brightness changes in one small cell. With the entrance measured from stillness (`&entry`), Win had at most six changes and Legend five. No recorded window crossed the helper's flash limit. These checks sample playback and cannot guarantee every device.

The hand tightens against the knee. The reconstructed cloth under the fingers is softer than the original hatching. Typecheck and 179 tests passed.
