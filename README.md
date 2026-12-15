# Rimefall

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yxy-hxb/when-the-mountain-calls-ascii/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yxy-hxb/when-the-mountain-calls-ascii/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One walker, nine river crossings, one way home. Play in desktop Chrome with `node serve.ts` from the repository root, then open `http://localhost:8080`. Node 22.18+ serves the static files. The game needs no packages or network access.

![A ram lines up its charge](screenshots/1-charge.png)

## Cross the pass

Move `@` with arrows or WASD. Click a reachable tile to hike until danger interrupts. Walk onto gear and supplies. Take `>` east through the nine regions. Read the clue before choosing a shrine `&`. After the avalanche follow `<` west and step onto `H` in Juniper Vale. Each lost bridge stays lost. Your gold footprints survive.

| Key | Effect |
|---|---|
| Movement into a foe | Deal 2 damage, or 4 if stunned |
| `.` or space | Wait, gaining two focus |
| `B` | Counter ram or wolf for two focus, then recover for four turns |
| `F` | Shove for one focus. With several neighbors, follow with a direction or cancel with `Esc`. Rocks hurt, rapids sweep ordinary foes away |
| `R` | Pull a distant attacker into reach for three focus. If several lanes are open, choose a direction or cancel with `Esc` |
| `H` / `Q` | Use an herb for seven health, or stun nearby enemies with a flare |
| `P` | Compare legal moves after enemy actions. Press a listed key to act or `Esc` to cancel for free |
| `M` | Survey visited regions, bridges, uncollected gear, springs and supplies without spending a turn. `]~[` marks a broken crossing |
| `?` / `Esc` | Read the guide or return to play |
| `N` | Choose a seed, or leave it empty to roll one |
| `R` after the ending | Retry the seed from the start |

A red lane resolves after your next action. Step aside to make a ram overrun you. A crow or wyrm can hit another creature in its line, and both pierce a brace. The crampons in region 1 grip ice and increase counter damage. The rope in 3 spans rifts. The lamp in 5 clears fog and adds three tiles to flare range.

Watch for a gold `x` in a charging ram’s path. Waiting lets the snare interrupt the charge, deal three damage, and leave the ram open to a finishing strike. The same snare costs you two health if you walk onto it first. A spring `o` restores all focus and clears brace recovery. Both disappear after one use.

Try `742803` for the bell, `742804` for the curse, and `742805` for the wyrm. Death ends the run. There is no saved checkpoint.

At the Ash Seal, `H` offers an herb without healing. `Q` burns a flare to break the curse and stun nearby enemies. With no supplies, stand on the seal and press `.` three consecutive times. Another action interrupts the chant.

## Verify

`node verify.mjs 0 12` checks combat, gear, deterministic generation and both bridge failures in every region for seeds 0 through 11. It checks that each piece of gear can be reached with earlier gear alone and that you can return from the true shrine with either bridge lost. It also plays three full expeditions through the turn engine. Change the first seed and count to repeat a different batch.

`MAKEFUN_OUTPUT_DIR=out node main.ts` builds the offline package in a fresh output directory using the unchanged kit library. `node replay.mjs` needs Playwright Core and its Chromium installation available separately. It routes browser requests to local game files, runs a full keyboard expedition, rewrites all four screenshots, and checks death, retry, seed entry and console errors.

Art, letterforms, map generation and game design by Pass Studio. The MIT starter server and dossier library are from make.fun. No external art or fonts are downloaded.

`node replay.mjs 742804` and `node replay.mjs 742805` enter the other two seeds through the keyboard menu and leave the submitted images untouched.

`node replay.mjs 2` also recreates the wolf and crow ambush on turn 385 twice. It checks that canceling is free and each shove direction yields its forecast health.

`node replay.mjs 8` tests a second ambush at turn 390. Pull the wyrm to the east to take only the crow strike, or pull the crow to the south and face the wyrm’s breath. The replay checks both choices against the forecast.
