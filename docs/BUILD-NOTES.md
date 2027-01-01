# Building UMBRA 35

[Play Until Sunrise](https://umbra.agentsignals.ai/#until-sunrise) · [Try the inspection](https://umbra.agentsignals.ai/#mimo) · [Open the flight manual](GAME.md)

## Three moments to watch

**At minute 35, a valve trips.** The player can keep processing the flood map at full power. That looks fine in sunlight. But with some panels isolated the computer may trap more heat than the station can tolerate. The forecast remembers the highest stored heat even when the station later cools off.

**The clamps close. The counter still reads 0/3.** Each service point has a stopping envelope, a pose, a required turn and a return motion. The rig uses the same port frame as the flight model. Two arms anchor MIMO, the others work the tool. A late, partial turn never advances the inspection count.

**The motor stops driving. Torque keeps rising.** Latch 03B gives a forecast of the final reading. The actual driver integrates the remaining motion. The reading on your flight card comes from your verified attempt.

| What to look at | Implementation | Repeatable check |
| --- | --- | --- |
| Integrate load, shadow, link and heat | [Flight model](../src/flight.js) and [orbit log](../src/until.js) | [Forecast, rewind and replay](../tests/until.test.mjs) |
| Brake, lock, work and withdraw | [Pilot](../src/mote.js), [guidance](../src/mote-assist.js) and [joints](../src/mimo-pose.js) | [Port motion and timeouts](../tests/mimo.test.mjs) |
| Drive the socket and the face from the active task | [Driver](../src/mimo-driver.js), [torque](../src/bolt-ops.js) and [pixels](../src/mimo-face.js) | [Contact and alignment](../tests/mimo-driver.test.mjs) |
| Load hardware on demand without burning mission time | [Scene choices](../src/load-scenes.js), [model transfer](../src/model-transfer.js) and [packaging](../pack.mjs) | [Late arrivals](../tests/load-scenes.test.mjs) and [fallback](../tests/model-transfer.test.mjs) |

## A repeatable design exercise

Run [Until Sunrise](https://umbra.agentsignals.ai/#until-sunrise) with the optical link at 92 kW. Open 12 radiator panels and reconnect the isolated pair at minute 35. Enable transmission at 72. The dawn forecast should be about **56.2 kWh** with **138 kWh** of computing energy. Now try just eight panels for the first leg. Reconnecting later will cool the loop, yet the first peak of roughly **12.7 kWh** still exceeds the limit. The review takes you back to the start of the first leg while retaining your settings.

The review rebuilds each recorded prefix. At each stop it asks whether a constant integer power setting can still deliver the map with all panels online. This is a conditional, achievable plan. The player still controls the valve, power and transmitter. The minimum load follows from the work left. A monotonic search finds the largest passing load. A separate exhaustive test checks each integer from 60 through 100 kW against direct integration.

## From concept to interactive scene

The team used OpenAI tools for design studies, programming and iteration, Blender for 3D parts and animation studies, and Three.js for the playable scene. The [early art prompts](../concepts/PROMPTS.md) and [later design references](../design/REFERENCES.md) document the visual work. The following reusable briefs condense the production process. They have been edited for clarity.

### Station at first light

> Design an original low-orbit computing station. Build a readable silhouette from a repeating service spine, modular compute bays, fourteen photovoltaic wings and twelve separate radiators. Give each deployment a visible hinge and leave room for the adjacent equipment. Frame a sunrise just behind the truss. Keep the atmosphere thin, cloud shadows legible and the dark side dark enough to see the city lights. At close range, show fasteners, guide rails and thermal blankets. Use geometry that survives a full camera orbit.

### MIMO 07

> Make one small orbital maintenance robot. Give it a warm white egg-shaped shell, a narrow rotating waist, an orange 07 and a curved black pixel display. Express attention through cyan eyes, a small mouth and amber cheeks. Four telescoping metal arms terminate in working grippers. In a charging pose, fold the tips first, retract all four arms and close the covers flush. At a service port, show the bottom pair gripping the rails while the upper pair align the driver. Check contact from the side as well as from the front.

### One playable orbit

> Connect deployment, a spare bay, two failed wings, an isolated cooling loop, a 35-minute eclipse and a timed downlink to one request from a rescue crew. Keep the numbers in one simulation. Let the player see a prediction and choose something else. Preserve the high-water mark of heat and the low-water mark of charge. On failure, find a decision the player can still change. On success, draw a personal flight record from their replay.

### A test for honest feedback

> Lock a port with too little time left to finish its turn. Stop exactly on the timeout. Verify the clamps can be closed while the inspection remains incomplete. Try a replay, a camera switch and a reload. None may grant credit. Then finish one complete motion and check that the counter advances exactly once. Repeat for the torque tool with the motor still coasting.

## Serving the first orbit

A visitor can pick a route while the station loads. Choosing [MIMO](https://umbra.agentsignals.ai/#mimo) reserves the four-arm rig for the service deck without starting a timed run. The original [wingtip view](https://umbra.agentsignals.ai/#mote) remains available.

**Model transport.** [The packer](../src/model-lanes.js) keeps offsets and JSON intact. It groups the bytes in the same position of successive vertices or indices, then stores differences modulo 256 in bounded blocks. The versioned payload determines the cache key before gzip. The browser inverts the transform in place. The original GLB stays available for direct use, old browsers and incomplete downloads. [Round-trip tests](../tests/model-lanes.test.mjs) compare reconstructed bytes against each of 25 source models.

**Surfaces.** The first frame uses smaller texture levels for most maps. It retains the original regional weather field because that image also determines the shape of the shadows. On the highest setting a 1536-pixel version of the cloud layers is present from the first frame. [The loader](../src/texture-levels.js) replaces textures as full-resolution images arrive, with at most two upgrades in progress. A failed upgrade leaves the working map in place. The single file uses embedded originals directly. The [level builder](../tools/flight-levels.mjs) can reproduce these preview sizes using FFmpeg.

## What is modeled

This is a fictional engineering game. Its batteries, heat buffer, orbit timing, radio windows and actuator tolerances are simplified for play. The [model notes](PHYSICS.md) distinguish the steady-state teaching exercise from the time-dependent mission. The game does not run a real flood prediction service. Mechanical audio represents onboard feedback conveyed to the player.
