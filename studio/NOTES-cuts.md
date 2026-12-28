# Black ink cuts

Open [the reel](http://127.0.0.1:5188/studio/cuts.html?audit). Try `?cut=T2&at=.47&seed=8`, `?cut=short&repeat`, or `?cut=T5&win&repeat`. The address uses a fraction. The helper seeks in seconds. Add `&alone` for solo timing.

The outgoing view becomes an inert stencil. Canvas draws wet ink over its moving edge. The incoming HTML stays in place and accepts taps throughout. The seed changes bristles and slope independently of the round. T4 opens a torn gap without moving the two halves independently.

## Main session hookup

In Changes.show remember the previous SceneName before updating it, even on the first show. For the default path call `cutFor(previous, scene, this.place.closest('.alone') !== null)` once per change. Keep the injected transition map for tests. The current destination-only map cannot distinguish a repick. Its calm guard skips animation completely. Let cutFor handle calm on the default path so eligible pairs dissolve over 300 ms. Keep finish and cleanup unchanged.

## Checks

Typecheck and 175 tests passed. Reviewed 40 ms steps. The helper measured 60.1 fps with live lobby at 1920×1080 and 375×812 in desktop Chrome. Slowest interval was 16.8 ms. The flash check found at most five brightness changes per second, zero area above three complete flashes. See cutsLast and soloLast in studio/look. Physical phone untested.

Air listed tools but reported get_file_problems and inspect_code unavailable. No IDE inspection ran.
