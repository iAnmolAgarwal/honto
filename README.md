# 本当 Honto: truth or lie?

A booth game for a big screen and everybody's phones. One person stands between two towers, and one of them will fall. A stranger from the crowd knows which. They may lie.

## How a round goes

1. A giant picks somebody from the crowd. Only that person's phone shows the safe tower.
2. They walk up to the runner, say LEFT or RIGHT to their face, and tell the truth or lie.
3. The runner locks LEFT or RIGHT on their own phone, and nobody else sees it.
4. Everybody else guesses TRUTH or LIE.
5. The host presses REVEAL. The runner leaps, and the giant shows its true face.

A game has ten rounds. Surviving nine wins, and ten makes you a legend. A correct guess scores a point, and so does fooling the runner. The best guesser plays next.

If too few people are there, spirits take their place. A spirit's eyes sometimes give the safe tower away. The front page is a game for one player against spirits only. It takes about three minutes and works without a connection after the first visit.

## Run it at a booth

You need Node (tested with version 26), one computer connected to the big screen, and a network that the phones can join.

```sh
npm install
npm run booth
```

The terminal prints four addresses:

| Page | For |
|---|---|
| `/screen` | the big screen |
| `/host` | the host's phone, tablet or laptop, with a private key in the link |
| `/leaderboard` | a second monitor with today's best |
| `/phone` | the crowd, through the QR code on the big screen |

The host has one large button for the next step, plus PAUSE and HELP. HELP can end a game or clear the whole day. The game keeps its state on disk, so a crash or a restart goes on where it stopped.

Add `?calm` to the big screen's address for still pictures and soft dissolves instead of the animation. The game does this by itself for people who asked their device for less motion.

## How it is made

- `src/game`: the rules, with no drawing and no network in them. The same code runs the booth and the game for one player.
- `src/server`: a Cloudflare Worker with one Durable Object for each booth. It decides which tower falls and sends that to the picked phone only, until the reveal.
- `src/screen`: turns what the server says into one scene, a few words and the score. `cuts.ts` picks the cut between two scenes.
- `src/alive`: the living scenes in three.js. Each one bends and lights our ink drawings, and falls back to the drawing itself on a slow computer.
- `src/phone`, `src/host`, `src/leaderboard`, `src/solo`: the other pages.

```sh
npm test            # the rules, the views, the story of a reveal, the cuts
npm run live        # a whole game against a real server
npm run trouble     # a bad day: dropped phones, a sleeping computer, late joiners
```

## Credits and licence

Every font, picture, sound and library is listed in [CREDITS.md](CREDITS.md). The voices, the sound effects and the song aren't covered by the code's licence. The song isn't in this repository, and the game plays without it.
