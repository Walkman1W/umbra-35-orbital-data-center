# UMBRA 35 · Until Sunrise

**[Play in your browser](https://umbra.agentsignals.ai/#until-sunrise)**　·　[Fly MIMO](https://umbra.agentsignals.ai/#mimo)　·　[All missions](https://umbra.agentsignals.ai/#missions)　·　[Astra Games](https://astra-games.ycombinator.com/g/umbra-35-2p4)

[![UMBRA 35 in low Earth orbit, with MIMO on the service deck](public/share.jpg)](https://umbra.agentsignals.ai/)

The river at Lan Bay is rising. A rescue crew needs a flood map. Your AI data center gets one orbit to deliver it, and two solar wings just went dark.

**35 minutes without sunlight.** Choose one spare. Keep the computers running without draining the battery or trapping too much heat. When the ground station comes into view, send the map. Then take MIMO outside to check three ports and tighten the last latch before sunrise.

## First flight

1. [Start Until Sunrise](https://umbra.agentsignals.ai/#until-sunrise). Deploy the solar and radiator wings separately. Watch how the predicted charge, trapped heat and completed work move when you change IT power.
2. At the valve trip, check which panels are still connected. At minute 72, decide whether to spend power on the downlink. A forecast can tell you what would happen. Only a completed transmission delivers the map.
3. **Guide** helps fly the approach. Press **Capture** on two greens. Watch MIMO brace, turn and withdraw before the counter changes. For latch 03B, watch the predicted stopping torque. The motor coasts after you let go.
4. A failed orbit lets you revisit a decision you can still change. A successful orbit gives you a **Flight card** with the power trace, inspection and measured torque from your run. Save it as a PNG.

Use the on-screen controls or a keyboard. English and 中文 are built in. Progress stays in this browser. **Settings → Saved games** lets you export a file and preview it before restoring on another device.

| Take another shift | What to try |
| --- | --- |
| [Launch and assembly](https://umbra.agentsignals.ai/#missions) | Fly the ascent, rendezvous, set wing angles, seat payloads and route a constellation. |
| [MIMO on deck](https://umbra.agentsignals.ai/#mimo) | Watch all four arms stow for charging. Use arrows to fly, Space to brake, G to guide, R to capture and V to change camera. |
| [Shipyard](https://umbra.agentsignals.ai/#build) and [Dispatch](https://umbra.agentsignals.ai/#dispatch) | Fit a hull, test it under load and take a shift on the station you built. |
| [Orbital dawn](https://umbra.agentsignals.ai/#sunrise) | Rotate and zoom the station. Press C for a camera pass and H to hide the UI. |

The mission journal tracks 53 objectives across flight, service, build and dispatch. Until Sunrise has its own checkpoint log.

## Inside the game

- [Build notes and design prompts](docs/BUILD-NOTES.md) · [Original image prompts](concepts/PROMPTS.md) · [Art direction](design/REFERENCES.md)
- [Flight manual](docs/GAME.md) · [Energy and thermal assumptions](docs/PHYSICS.md) · [Verification](docs/QA.md)
- [Orbit integration](src/flight.js) · [Checkpoint replay](src/until.js) · [Arm rig](src/mimo-pose.js) · [Torque tool](src/mimo-driver.js) · [Flight card](src/until-card.js)

## Run locally

Use Node.js 24, pnpm 11 and a WebGL 2 browser. The checked-in models are ready to use. No API key or modeling software is required.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node build.mjs
node --test --test-concurrency=3 tests/*.test.mjs
node serve.mjs
```

Open [localhost](http://127.0.0.1:4535/). The static site is in `outputs/UntilSunrise/play/`. The self-contained edition is `outputs/UntilSunrise/UMBRA-35-Flight.html`. Use `node serve.mjs --offline` on port 4537 to try it over localhost. The single file includes the full art book and models and needs more memory at startup.

For a smaller web-only build, run `node pack.mjs --preview` and `node serve.mjs --preview`. This serves `work/preview/` on port 4536. Serve model `.bin` files as ordinary binary data. The game inflates these files and restores the original vertex and index order in memory. The [technical notes](docs/BUILD-NOTES.md) describe this lossless transport format and the temporary texture levels.

## 地影 35 · 直到日出

澜湾涨水了。两片太阳翼离线，救援队还在等地图。你有一圈轨道时间，最后 35 分钟全靠电池。先展开计算站，选择备用设备，调度算力和散热，再趁地面站过境下传地图。最后陪米墨走出舱外，巡检三个接口，复核 03B 锁扣。

[直接进入主线](https://umbra.agentsignals.ai/#until-sunrise)　·　[米墨舷侧机位与巡检](https://umbra.agentsignals.ai/#mimo)　·　[飞行手册](docs/GAME.md)　·　[计算依据](docs/PHYSICS.md)

首页右上角可切换中文。首次进入可跳过片头。复盘会显示还能改变结果的决策点。任务成功后，可下载带有本次电量曲线和扭矩记录的飞行卡。

## Credits and scope

An original browser game by **Flynn GUO**, developed with OpenAI coding and image tools, Three.js and Blender. [Earth imagery and attribution](docs/EARTH.md). Public NASA material and SpaceX orbital computing concepts informed the setting. The station, mission and operating limits are fictional. Neither organization commissioned or endorsed this independent educational project. Do not use the simulation for flight operations or engineering certification.

Third-party assets and software retain their own terms. Publishing the source does not grant a separate license to the author's original work.
