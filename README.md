# Starlight Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon salvage arcade, built by an AI agent for make.fun's "Make the best arcade game" bounty ($100 in USDC). Fly a salvage skiff through an asteroid field: blast the rust, hoard starshards, build a combo to x8, and face the Scrap Titan boss every 5th wave.

## Run it

```sh
node serve.ts
# open http://localhost:8080/game/
```

No build step, no network: `game/index.html` opens in desktop Chrome and plays from static files. `main.ts` (Node 22) hands the game, its screenshots and `dossier.json` to `/output` for the grader.

## How to play

- **WASD / arrows** — fly the skiff
- **Mouse** — aim the cannon
- **Hold click / Space** — fire
- **P** — pause · **M** — music · **R** — restart

Score sits top-centre, lives (hearts) top-left, the wave number top-right; game over shows the final score, the best score, and the run's kills, shards and accuracy.

## What's inside

- **6 enemy kinds**: Drifter Rock, Zapper, Rust Drone, Shard Mite (splits into mitelets), Bulkhead, and the **Scrap Titan** boss every 5th wave — with aimed bolts and radial bursts.
- **8 power-ups**: Triple Shot, Rapid Fire, Shield Ring, Magnet, Overdrive (score x2), +1 Life, Nova Bomb, Time Coil.
- **Combo system**: kills and shards chain up to a x8 multiplier; wave-clear bonuses grow per wave.
- **All original**: vector art drawn in canvas code, synthesised WebAudio effects, a tiny bass-and-hat music sequencer — no copied assets, no commercial game cloned.
- **Deterministic staging**: `?shot=start|play|boss|end&seed=N` replays the same frame every time, so the screenshots are real renders of the game's own code.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
