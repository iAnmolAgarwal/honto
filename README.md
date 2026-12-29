<!-- The two links of this page. -->

[play]: https://playhonto.vercel.app
[film]: YOUTUBE_LINK

<p align="center"><sub>Made for the <a href="https://cloud9.devpost.com">Cloud9 x JetBrains: Sky's the Limit Hackathon 2026</a>, Category 3 (Event Mini Game)</sub></p>

<h1 align="center">本当 Honto: truth or lie?</h1>

<p align="center">Honto is a game for event booths. A stranger from the audience tells the player which of two towers is safe, and the player and everybody watching have to work out whether it's a lie.</p>

<p align="center">The name 本当 is read "honto". It's Japanese for "really?", which is what you ask somebody when you aren't sure they're being honest.</p>

<div align="center">

[**Play in your browser**][play] &nbsp;·&nbsp; [**Watch the film**][film] &nbsp;·&nbsp; [**Run it at a booth**](#at-a-booth)

<img alt="Code: MIT licence" src="https://img.shields.io/badge/code-MIT-ff5000?style=flat-square&labelColor=0c0c0c"> <img alt="Built with TypeScript and three.js" src="https://img.shields.io/badge/built_with-TypeScript_and_three.js-ff5000?style=flat-square&labelColor=0c0c0c"> <img alt="Server: Cloudflare Durable Objects" src="https://img.shields.io/badge/server-Cloudflare_Durable_Objects-ff5000?style=flat-square&labelColor=0c0c0c">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/leap-still.webp">
  <img src="docs/media/leap.webp" width="880" alt="The big screen during a round of a recorded game, drawn in black ink. A giant bends over two broken towers with a small hooded runner between them. Solar Kite has said that RIGHT is safe. The runner leaps to the left, the giant's fist smashes the tower on the other side, and the runner lands in a splash of colour. The giant's face breaks open in fury and the screen says: Solar Kite lied. Safe.">
</picture>

<sub>One round on the big screen, from a recorded game. Solar Kite says that RIGHT is safe, but the player doesn't believe it and goes LEFT.</sub>

</div>

## Watch the film

[<img src="docs/media/film.webp" width="880" alt="Cover of the film, drawn like a manga: the word 本当 in white brush strokes, a boy with headphones and a phone, and the words: This is Honto, means really, a game of truth or lie. A play sign is in the middle.">][film]

<!-- PLAYER: once the repository is public, drag the mp4 into any comment box on GitHub, and paste the address it gives you
     (https://github.com/user-attachments/assets/...) here, on a line of its own with an empty line above and below.
     GitHub then shows a player with sound, and the thumbnail above can go. The file may have 10 MB on a free account and 100 MB on a paid one. -->

The film explains the whole game in under three minutes. The people in it are drawn, and the game on their screens and phones is the real one.

## Why we made it

Our inspiration was that while one player plays at a gaming booth, everyone else is waiting. We wanted a game that everybody at the booth can play together, so that the people in the queue already have something to do.

In Honto, people scan a code on the big screen, get a name, and use their own phone as the controller. They don't have to install anything. In every round the game can pick any of them as the stranger who knows the secret, and all the others vote on whether that person is telling the truth. Whoever guesses best is asked to be the next player, so it's worth staying and watching people closely.

<img src="docs/media/whole-audience.webp" width="880" alt="A drawn picture from the film: many hands hold up coloured phones in front of the giant on the big screen. One large phone shows the real voting page with the buttons TRUTH and LIE. The caption says: Here, the whole audience plays. Every phone is a controller.">

<sub>A drawn picture from the film. The page on the large green phone is from the real game.</sub>

## How a round works

The player is called the runner. On the big screen their figure stands between two towers, and one of the towers is going to fall. A giant stands over them, and in every round it picks one person from the audience, who learns which tower is safe. There is also a host, who works at the booth and moves the game on.

The pictures below all come from the same round, in which Amber Turtle is the runner. The game gives everybody a name like that when they join.

### 1. The giant picks somebody

<img align="left" width="420" src="docs/media/round-1-picked.webp" alt="The big screen: the giant holds out an open hand, lit in yellow, next to the name THUNDER FOX.">

It can be anybody in the audience, and this time it's Thunder Fox. Their name appears on the big screen, and their phone asks them if they're ready for a secret.

<br clear="left">

### 2. Only their phone shows the secret

<img align="left" width="420" src="docs/media/round-2-secret.webp" alt="Two phones at the same moment. Thunder Fox's phone says: The safe tower is RIGHT. Lie or tell the truth. If the runner falls, you get a point. Below are the buttons SAY LEFT and SAY RIGHT. Everybody else's phone says: Watch Thunder Fox. Will they lie? You guess next.">

Thunder Fox can see that the RIGHT tower is the safe one. Everybody else is only told to watch them.

Now Thunder Fox has to decide whether to tell the truth or to lie. They get a point if the runner falls.

<br clear="left">

### 3. They tell the runner where to go

<img align="left" width="420" src="docs/media/round-3-advice.webp" alt="The big screen: a speech bubble from THUNDER FOX says LEFT IS SAFE. The giant watches from above, and the runner crouches between two towers marked LEFT and RIGHT.">

Thunder Fox walks up to the runner, looks them in the eye and says that LEFT is safe. The big screen shows it too, so that everybody at the booth knows what was said.

<br clear="left">

### 4. Everybody decides

<img align="left" width="420" src="docs/media/round-4-votes.webp" alt="Two phones at the same moment. The audience's phone asks: Is Thunder Fox lying? with the buttons TRUTH and LIE. The runner's phone says: Find Thunder Fox. Look them in the eye. with the buttons LEFT and RIGHT.">

The people in the audience vote TRUTH or LIE on their phones, and everyone who guesses correctly gets a point.

At the same time the runner chooses LEFT or RIGHT on their own phone. That choice stays secret until the host presses REVEAL.

<br clear="left">

### 5. The host presses REVEAL

<img align="left" width="420" src="docs/media/round-5-reveal.webp" alt="The big screen in orange and black: the giant's face has broken open into a furious one, its hand crushes the left tower and the runner falls. The words say: THUNDER FOX LIED. YOU FELL.">

Now everybody sees who was honest. The runner leaps to the tower they chose, and the giant's face turns calm if the stranger told the truth and furious if they lied. Here the runner believed Thunder Fox and fell, so Thunder Fox gets the point.

<br clear="left">

### How the runner wins

A game has ten rounds. The runner wins with nine safe rounds, which means that they can fall once, and somebody who is safe in all ten becomes a legend. After a second fall they can't win any more, but the game gives them a new goal, which is usually to be safe in four of the last five rounds. Our two recorded games took between five and six minutes each.

If only a few people are at the booth, the computer plays the missing strangers, and we call those spirits. A spirit can lie as well, but its eyes point to the safe tower six times out of ten, so it pays to look at them.

## Screens from the game

All of these pictures come from a recording of two full games in the browser, in which a script did the tapping for eleven players and the host.

### The big screen

<img src="docs/media/screen-legend.webp" width="880" alt="The big screen in full colour: the runner stands on a tower in front of a bright sun, with a scarf of many colours, next to the giant's calm face. The words say: 10/10. LEGEND.">

Most of the game is black and white with one orange. This ending is in full colour, and it only appears when a runner is safe in all ten rounds, as Rusty Tiger was here.

<img align="left" width="420" src="docs/media/screen-truth.webp" alt="The big screen in orange and black: the giant's calm face, the runner falling, and the words: LUNAR WHALE TOLD THE TRUTH. YOU FELL.">

A stranger doesn't have to lie to win. Lunar Whale told the truth here, but the runner had already been fooled once, didn't believe it and fell.

<br clear="left">

### A player's phone

<img width="410" src="docs/media/phone-first-half.webp" alt="Two pictures of one phone. When they join: You are Rusty Tiger. You're part of the giant now. A button says: I want to play first. When they vote: Thunder Fox says LEFT is safe, and the button LIE is chosen."> <img width="410" src="docs/media/phone-second-half.webp" alt="Two more pictures of the same phone. After ten rounds: You guessed LIE, plus 1 point. 1st in the crowd. 10 points. The best guesser plays next. Before the next game: You're next. Do you want to play? The buttons are PLAY and PASS.">

This is Rusty Tiger's phone during the first game. They join, vote in every round, come first in the audience, and are asked if they want to be the next runner.

### The host's page

<img align="left" width="420" src="docs/media/host.webp" alt="The host's page at two moments. Before the game: 11 joined, 11 awake, and one very large button that says START. Before the reveal: Amber Turtle has chosen, 9 of 9 have guessed, and the large button says REVEAL. Below it are two small buttons, PAUSE and HELP.">

One person runs the whole booth from their own phone, tablet or laptop. There is one large button for the next step, so the game waits until people are ready.

PAUSE stops the game, and HELP is for the moments when something goes wrong, for example when the picked person has walked away. The host can't see which tower is safe either.

<br clear="left">

### The leaderboard

<img src="docs/media/leaderboard.webp" width="880" alt="The leaderboard: Today's best. First Rusty Tiger with 10/10, second Amber Turtle with 8/10. On the side is the title 本当, Truth or lie?, and: 2 games today.">

The best runners of the day have a page of their own, which is meant for a second monitor.

## Try it

### On your own

[Open the game in your browser][play], turn the sound on and press PLAY. You play against spirits, and you choose a tower with the arrow keys, a click or a tap. A game takes about three minutes. After your first visit it also works without a connection.

### With friends

Open the same address on a laptop and press PLAY WITH FRIENDS. The page then shows two steps. One person scans the first code with their phone and becomes the host, or hosts from a second window on the same laptop. After that the window turns into the big screen, and everybody else scans the code they see there.

One phone is enough to try it, because the computer plays the missing people. The game you open this way is private: only people who have its code can join, and it disappears after three hours without use.

### At a booth

You need a computer that is connected to a big screen, [Node.js](https://nodejs.org) (we use version 26), and a network that the phones can join. Open a terminal in the folder of this repository and run:

```sh
npm install
npm run booth
```

The terminal then prints the address of each page:

| Page | Who it's for |
|---|---|
| `/screen` | the big screen |
| `/host` | the host, on a phone, tablet or laptop; the link contains a private key, so don't share it |
| `/leaderboard` | a second monitor, if you have one |
| `/phone` | the audience, who get there with the QR code on the big screen |

Everything runs on that one computer, and the booth doesn't need the internet while it's running. It saves every step, so after a crash or a restart the game goes on where it stopped.

If moving pictures are a problem at your event, add `?calm` to the address of the big screen. It then shows still pictures with soft changes between them. The game does the same by itself for everybody whose device asks for less motion.

You can also put your own copy on the internet with `npm run publish`. The first lines of [`src/server/publish.mjs`](src/server/publish.mjs) explain which accounts and settings it needs.

## How it's built

Every booth is one [Durable Object](https://developers.cloudflare.com/durable-objects/), which is a small program with its own storage that runs at Cloudflare or, with `npm run booth`, on your own computer. It decides everything that happens in the game, and it tells each device only what the people in front of that device may know.

```mermaid
flowchart LR
    booth["One booth =<br/>one Durable Object<br/><br/>rules, secret,<br/>votes and scores"]
    booth -->|"the scene, and the result after REVEAL"| screen["Big screen"]
    booth -->|"which tower is safe"| stranger["The stranger's phone"]
    booth -->|"what the stranger said"| runner["The runner's phone"]
    booth -->|"what the stranger said"| audience["Everybody else's phone"]
    booth -->|"the next step"| host["The host's page"]
    booth -->|"the best runners of the day"| board["Leaderboard"]
    classDef default fill:#f7f1e8,stroke:#0c0c0c,color:#0c0c0c
    classDef heart fill:#ff5000,stroke:#0c0c0c,color:#0c0c0c
    classDef secret fill:#f7f1e8,stroke:#ff5000,stroke-width:4px,color:#0c0c0c
    class booth heart
    class stranger secret
```

The big screen isn't told which tower will fall until the host presses REVEAL, so its pictures can't give the answer away. Even the messages to the phones are filled up to fixed sizes, so that nobody can tell from the length of a message who has the secret.

The drawings were made from our own designs with OpenAI's image tool. We cut them into layers, and [three.js](https://threejs.org) bends, lights and moves those layers, so the giant seems to breathe and still looks drawn. The leaps are short films that we made in Blender from the same drawings.

The rules are kept apart from the drawing and the network. That is why the same rules can run a booth with a full audience and the game for one player.

| Folder | What's in it |
|---|---|
| [`src/game`](src/game) | the rules, and what each device may know |
| [`src/server`](src/server) | the Cloudflare Worker, the Durable Object and the two start scripts |
| [`src/screen`](src/screen) | the big screen, including the cuts between two scenes |
| [`src/alive`](src/alive), [`src/opening`](src/opening), [`src/living`](src/living) | the moving drawings, the opening of a game, and two other looks for the big screen (`?world=lantern` and `?world=storm`) |
| [`src/phone`](src/phone), [`src/host`](src/host), [`src/leaderboard`](src/leaderboard), [`src/solo`](src/solo), [`src/friends`](src/friends) | the other pages |
| [`test`](test) | the tests of the rules, and whole games against the real server |
| [`studio`](studio) | the written tasks and notes of the coding agents, and pages to look at single scenes |

There are more than 200 automatic tests. One of them plays 2,100 random games and checks that no game gets stuck, that no secret leaks, and that a runner who chooses without thinking isn't rewarded for it.

```sh
npm test
```

Two more tests play against the real server. `npm run live` plays a whole game with 70 simulated phones and kills the server on the way, to check that everybody can carry on afterwards. `npm run trouble` plays a bad day at a booth, on which the computer falls asleep and a second screen opens in the middle of a reveal. They need the built pages, so run `npm run build` before them, and stop your own booth first.

## How we used JetBrains tools

We opened the project in WebStorm, and a part of the game was built in JetBrains Air, which runs inside WebStorm. There the coding agent Codex worked from written tasks and built these parts:

- the cuts between the screens, such as the brush stroke and the torn paper, with their tests ([`src/screen/cuts.ts`](src/screen/cuts.ts))
- the ten ending scenes ([`src/alive/finale.js`](src/alive/finale.js))
- five improvements that it proposed itself after inspecting the whole game ([its report](studio/INSPECTION.md))
- the repair of the runner's scarf in the films of the leap

WebStorm's inspections also checked the code after large changes. The two biggest checks reported 58 and 61 things. We fixed the real ones, such as names that a day of changes had left behind, and the rest were false alarms.

The rules, the server and the first moving scenes were made outside JetBrains tools, with Claude Code and with Codex in a terminal, and so was the film. We didn't use Junie. AI agents wrote the code, while the decisions about the idea, the story and the look were made by a person, who tried the versions on their own screen and threw many of them away.

## Credits and licence

The code is free to use under the [MIT licence](LICENSE). The voices, the sound effects and the song are not covered by it, and all rights to them are reserved. The song isn't in this repository, because its licence doesn't allow us to hand the file out, and the game plays without it.

[CREDITS.md](CREDITS.md) says where the libraries, fonts, pictures and sounds come from, and which licence each of them has.
