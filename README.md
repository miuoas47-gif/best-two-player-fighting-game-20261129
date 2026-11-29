# best-two-player-fighting-game-20261129

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/miuoas47-gif/best-two-player-fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/miuoas47-gif/best-two-player-fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember Clash — a two-player fighting game for one keyboard and one screen. Kira the Ember Knight faces Sena the Frost Warden in a sunset dojo: best of 3 rounds, 60 seconds a round, health bars, a meter that empowers your fireball into a Burst, and a K.O. that ends the round. Jab, heavy kick, fireball, jump kick, block, hitstop, hit sparks and screen shake — everything a fighting game needs, drawn procedurally in canvas with no assets and no network.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Player 1 — Kira: A / D move, W jump, S block, F jab, G heavy kick, H fireball.
Player 2 — Sena: arrow keys move / jump / block, `,` jab, `.` heavy kick, `/` fireball.
Enter or click starts; H shows How to Play; P pauses.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library (`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=6gvkzysc&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
