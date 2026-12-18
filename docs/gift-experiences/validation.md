# The Art of Unwrapping validation

Validated on December 18, 2026, against the local production build. All test letters and identities are fictional.

## Implemented and exercised

The four additional experiences have distinct runtime modules, geometry, materials, camera paths, interaction prompts, reveal compositions, and dynamically imported bundles. `classic` remains the fifth option. The shared player keeps the private prologue, ready-to-open click, reveal request, pause/skip/replay, reading layout, and return path separate from each opening module.

| Experience | Live-scene elements exercised | Browser result |
|---|---|---|
| A Universe Within | Nested sky render target, planets and orbital rings, constellation, private letter | WebGPU desktop and WebGL 2 mobile emulation passed |
| The Celestial Clock | Interlocking gears, opening enamel panels, mechanical rings, private letter | WebGPU desktop passed |
| Paper Messenger | Single-sheet fold mesh, lake flight path, particle trail, unfolded letter | WebGPU desktop passed |
| Frozen Memory | Transmissive crystal case, separated shards, melt particles, private letter | WebGPU desktop passed |

For each experience, browser automation redeemed an isolated staging fixture, waited for the shared 26-second prologue to reach its ready state, verified there was no reveal request before the second click, completed the opening, checked the fictional letter, and returned to the world without page errors. The same path was exercised against the production Worker and domain. That run also tested refresh recovery, repeat reading, reissue, rejection of the old credential, and archiving the fixture.

The standard gift-world browser pass exercised all four editions in desktop WebGPU and checked the discovered-edition picker. A three-round visit stress pass ended with stable geometry count after the first visits and no page errors. The mobile viewport test used WebGL 2 emulation in desktop Chrome. It does not establish performance on a physical phone.

After publication, the same ordinary-gift browser pass also succeeded on both `https://merrychristmas.cc.cd/` and the Cloudflare Pages mirror. Both reported WebGPU, loaded the four edition chunks on demand, and finished with no page errors. The Pages mirror's manifest exactly matches the GitHub Pages manifest for build `99a31a483b0e75f7` and all 62 assets. The mirror health endpoint returned 200, its visitor preflight returned 204 for the official site's exact origin, and an unauthenticated visitor request returned 401 with `private, no-store`. The direct production Worker health endpoint returned 200. DNS was unchanged.

## Evidence

Each MP4 is a real browser recording of the staging fixture, including the shared prologue, its selected opening, and the reading view. The original higher-resolution WebM recordings remain in the ignored `.work/private/video-*` folders. These compact copies are 960×540, 20 fps, without audio. Still images are sampled from the same runs.

| Edition | Opening | Reading | Recording |
|---|---|---|---|
| Universe | [frame](../../showcases/experiences/universe-opening.jpg) | [frame](../../showcases/experiences/universe-reading.jpg) | [video](../../showcases/experiences/universe.mp4) |
| Clock | [frame](../../showcases/experiences/clock-opening.jpg) | [frame](../../showcases/experiences/clock-reading.jpg) | [video](../../showcases/experiences/clock.mp4) |
| Paper | [frame](../../showcases/experiences/paper-opening.jpg) | [frame](../../showcases/experiences/paper-reading.jpg) | [video](../../showcases/experiences/paper.mp4) |
| Frozen | [frame](../../showcases/experiences/frozen-opening.jpg) | [frame](../../showcases/experiences/frozen-reading.jpg) | [video](../../showcases/experiences/frozen.mp4) |

[WebGL 2 mobile-viewport reading frame](../../showcases/experiences/webgl2-mobile-reading.jpg)

## Q1–Q29 coverage and limits

- **Implemented in this release:** Q1–Q4, Q6–Q8, Q10–Q12, Q15–Q16, Q18–Q24, Q26–Q28. These are the four distinct editions, shared private/public player integration, unique live scenes and materials, automatic and guided interaction, content handoff, 20–30-second opening configurations, stable gift assignment, sky/gear/paper/crystal content, local visual configuration, dynamic module loading, WebGL 2 compatibility, and edition-specific reading/return behavior.
- **Partially implemented or not demonstrated by this verification:** Q5, Q9, Q13–Q14, Q17, Q19–Q20, Q25, and Q29. Auto playback and manual prompts are present, but no independent frame-by-frame art-direction review was performed. The existing private prologue leads into the chosen gift, but the hero parcel does not yet acquire a fully distinct geometry before its ready pose. The universe sequence uses a camera dive into a nested scene, without an unlimited-space guarantee. Controls cover the implemented guided actions, not a broad free-form exploration mode. Clock and paper reading frames use the shared high-resolution letter overlay rather than fully converting every mechanism surface into a physical paper carrier. The paper mesh is one animated sheet with an origami-crane-like silhouette, but its silhouette needs more review across the full flight. Music selection currently reuses the site's existing score/silent choices and does not provide four separately composed scores or a complete set of edition-specific foley cues. Q29's full 4K/60 performance target, physical mobile hardware, and longer-duration resource soak were not verified.
- **Not part of this release's verification:** public third-party device testing, physical-phone testing, a full offline D1 disaster restore, and real-user content. None was used for this validation.

## Build and test results

- `npm run check`, `npm run lint`, and `npm test` passed. The test suite reported 19 passing tests.
- `npm run atelier` and `npm run build` passed. Reproducible release build `99a31a483b0e75f7` reports 7,126,354 bytes for the standard profile and 2,966,388 bytes for the low-data profile. The four edition modules are lazy chunks, separate from the initial renderer chunk.
- `node tests/openings.mjs` passed in desktop WebGPU and mobile-sized WebGL 2 modes. `STRESS=3 node tests/openings.mjs` passed after restricting the discovered-edition assertion to the full-coverage run.
- `node tests/production.mjs --owner-check` passed after the owner signed in. The first attempt did not count the Pages relay's reveal request and stopped at its test assertion. The test now counts both the Pages relay and Worker endpoints. No production business-flow defect was found.
- `node tests/secret-browser.mjs` passed for all four selected editions in isolated staging, including the full reveal and reading flow. The WebGL 2 mobile-sized Universe run also passed.
- `npm run e2e`, `node tests/audio.mjs`, `node tests/loading.mjs`, and `node tests/offline.mjs` passed. Sound playback continued beyond the film and looped. GitHub Pages deployment run 50276648936 passed build and publish. HTTP on the official domain redirects to HTTPS, and both official Pages and the mirror returned 200.

The texture memory figure in `renderer.info.memory` is a browser estimate of allocated texture bytes, not downloaded bytes or measured physical VRAM. FPS and 4K/60 guarantees are not inferred from the automated desktop or emulated mobile runs.
