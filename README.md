# The Magpie Room

A tiny first-person casino that runs in your browser. Play money only: nothing to buy, no ads, no tracking, no accounts.

**[Get it for your computer](https://github.com/wallywestflash56-collab/the-magpie-room/releases/latest/download/the-magpie-room.html)** · **[Get the Android app](https://github.com/wallywestflash56-collab/the-magpie-room/releases/latest/download/the-magpie-room.apk)** · [All downloads](https://github.com/wallywestflash56-collab/the-magpie-room/releases/latest)

![Lucille, the cashier, at her kiosk](docs/kiosk.jpg)

One small room, six people who work there, and you.

- **Blackjack, roulette and baccarat**, each with a dealer who actually deals the cards and spins the wheel
- **Four slot machines** with levers to pull
- **Idris**, who flips a coin for you, for free, as often as you like
- **A bar** where every drink has its own trick, from a flaming Blue Blazer to Moroccan mint tea poured from a great height
- **Lucille**, who might lend you money when you go broke, if you beg. She remembers what you owe.
- Works with mouse and keyboard, or on a phone: sideways you walk around, upright you pick a game from a menu
- Light on your machine: it draws 60 frames per second, and settles for 30 on slower machines

| | |
|---|---|
| ![The bar](docs/bar.jpg) | ![Roulette](docs/roulette.jpg) |
| ![The fireplace and the gramophone](docs/room.jpg) | ![The menu on an upright phone](docs/phone.jpg) |

## Download and play offline

1. Get `the-magpie-room.html` from the [latest release](https://github.com/wallywestflash56-collab/the-magpie-room/releases/latest).
2. Double-click it. The whole game is in that one file, music included.

On an Android phone, get `the-magpie-room.apk` from the same page and open it. It needs Android 7 or newer.

To host it yourself, use `the-magpie-room-web.zip` instead: unzip it on any web host.

## Controls

| Key | Does |
|---|---|
| W A S D | Walk (Shift to hurry) |
| Mouse | Look around. Hold the right button to walk |
| C | Straight to the coin flip |
| E | Sit down, get up |
| Space | Deal, spin, pull; hold to speed things up |
| M | Sound |
| Esc or P | Pause |

On a phone held sideways, tap a table to walk over and sit down. Held upright there is no walking: pick a game and you are at the table.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm ci
npm run dev      # play at http://localhost:5190
npm test         # check the rules of the games
npm run build    # website in dist/
npm run single   # one-file version in dist/single/
```

It is plain JavaScript with [three.js](https://threejs.org). The people, furniture and sound effects are all made in code; there are no model files. `src/main.js` is the way in, and each table has its own file next to it.

To add a song, put the mp3 in `src/assets` and list it at the top of `src/audio.js`. Only send songs that everyone is allowed to share, and add them to [MUSIC.md](MUSIC.md).

## Working on it together

Claude and ChatGPT both help build this game. The rules they share are in [AGENTS.md](AGENTS.md), and they leave each other a note in [notes](notes) with every push.

## Making a release

Push a version tag. GitHub tests the game, builds both downloads and puts them on the Releases page.

```sh
git tag v1.1.1
git push origin v1.1.1
```

## License

Copyright (C) 2026 noretreat

The code is free software under the [GNU General Public License](LICENSE), version 3 or later. You can use it, change it and share it. If you share your own version, you have to share its source under the same license. It comes with no warranty.

The music is not covered by that license: see [MUSIC.md](MUSIC.md). three.js and the fonts keep their own licenses, in [licenses](licenses).
