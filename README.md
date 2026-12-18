# NOËL — The Silent Night

[Visit the alpine lake](https://merrychristmas.cc.cd/) · [简体中文](README.zh-CN.md) · [Watch the film](showcases/Noel.mp4) · [Production notes](docs/production.md)

![A golden fir and its reflection beneath the Mont Blanc peaks](showcases/noel.jpg)

A 79-second interactive Christmas film in five acts. From the Mont Blanc skyline the camera descends to a lake reflection, passes snow on balsam needles and a glass ornament, then follows a satin bow as it opens. Light rises from the box to the crown before the fir dissolves into stardust. Every shot is rendered in real time. Open **Send a wish** for a personal card, or **Photo mode** to frame the scene.

## Visit

- Select one of the seven gifts on the snow or in **Gifts**. Pause, scrub, replay, turn a crystal, play the music box, or break the seal on a folded letter. [Watch the interaction](showcases/Unwrap.mp4) or [inspect the ribbon at quarter speed](showcases/Silk-quarter-speed.mp4).
- Drag to orbit. Scroll or pinch to zoom. Arrow keys move the camera and +/− zoom. Tap a branch to stir the lights.
- Space pauses playback when focus is on the page. S scatters or gathers the tree. M plays the finale. H hides or restores the interface. Esc returns. The timeline supports seeking, skipping and replaying.
- Sound is on by default. **Christmas List** by Anson Seabra starts automatically where permitted, or after the first interaction. Reduced-motion mode starts quietly. Playback continues across the final card and loops independently of the 79-second film. The recording is separately licensed. The settings panel has music, wind, quiet mode, optional tilt and quality. Switching quality rebuilds the scene while retaining the current camera.
- The photo panel controls lens, framing, depth, focus, exposure and color. The download is a newly rendered PNG. Clips use the current canvas and run for up to 30 seconds. Enable sound before recording to include the mix.
- Copying a card puts its text in the URL fragment. Anyone with the link can read it. Use fictional or non-sensitive text. Local saving is optional. Clear stored preferences and drafts from settings.

## Start locally

Use Node 24 (tested with 24.11.1) and npm. Serve from localhost or HTTPS. Opening the HTML directly will not load ES modules.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5190
```

Open [the local preview](http://127.0.0.1:5190/). Append `?gl` to exercise WebGL 2. A static card and retry action appear if neither graphics backend works.

```sh
npm run check
npm run lint
npm test
npm run build
npm run preview
npm run e2e
```

The browser tests serve the production build at a repository subpath and use installed Chrome via Playwright. Set `CHANNEL=msedge` to exercise Edge. Close any process occupying port 5187 first. The suite uses its own isolated browser context.

## Develop and publish

- `src/main.ts` owns the lifecycle. `world.ts` wires the renderer, director, scene and performance policy. `story.ts` is the timeline and reversible animation state. `scene/` hosts the geometry and shaders.
- `production/` contains the procedural texture source, tree bridge and Blender assembly. `showcases/` contains actual render captures. Neither enters the visitor bundle.
- [Terrain sources and licenses](production/terrain/README.md) · [Production and troubleshooting](docs/production.md) covers the GPU paths, cameras, editing and export. [Validation](docs/validation.md) records measured performance and remaining limitations.
- For a fork, set Pages to **GitHub Actions**, update the cover URL in `index.html` and the public links here, then push to main. The workflow tests and builds before deploying only `dist/`. All runtime URLs are relative.

[MIT](LICENSE) covers the original code and artwork. See [notices](THIRD_PARTY_NOTICES.md) for terrain, sky, scanned materials, fonts, libraries and soundtrack. The recording is excluded from the MIT license.
