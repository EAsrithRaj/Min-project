# The Dark Archive

A shared, scroll-driven entrance for Sushanth and Asrith. The current milestone ends at each developer’s portfolio title. Personal introductions and the project exhibition are reserved for later work.

[Review the screenshots and test results](docs/verification.md) · [Artwork and licenses](assets/README.md) · [Prepare future portraits](assets/photographs/README.md)

![Two hands from The Creation of Adam reach toward a point of light above The Dark Archive](docs/screenshots/desktop-opening.jpg)

## Run locally

Tested with Node 24.14.0 and npm 11.9.0. The repository includes the hand crops and fonts. The entrance runs with no personal photographs, remote image requests, accounts or API keys.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a production preview, run `npm run build` and `npm run preview`. The build writes to `dist/`.

## Explore the entrance

1. Scroll down or activate **Scroll to explore**. The hands recede and the two illuminated sculptures appear.
2. Hover or focus either sculpture. **Sushanth is on the left** and **Asrith is on the right**. Use the arrow keys while a choice has focus. Click, tap, or press Enter or Space to select.
3. Continue scrolling or activate **Scroll to enter**. For Asrith, Adam reaches right as the scene travels left. For Sushanth, God reaches left as the scene travels right. Portrait screens center the selected bust above the title.
4. Scroll back, press Escape, or activate **Choose another** to return to the selection. **Index** jumps between scenes. The arch returns to the opening. **Artwork info** identifies the fresco.

The motion control follows the operating system preference until toggled. Reduced motion uses still particle projections and opacity changes. A missing or lost WebGL context also uses static projections, with both profiles still selectable. The page uses native vertical scrolling throughout.

## Code and files

The workspace started empty. This milestone added the following groups of files.

| Location | Responsibility |
| --- | --- |
| [index.html](index.html), [src/main.tsx](src/main.tsx), [src/Entrance.tsx](src/Entrance.tsx) | Asset preloads, React entry point, scene state, navigation and focus handoff |
| [src/animations/](src/animations/) | GSAP and ScrollTrigger timelines, motion preference and scroll progress across resizes |
| [src/components/scenes/](src/components/scenes/) | Opening, atmospheric dust, profile buttons and individual lighting |
| [src/components/hand/](src/components/hand/), [src/components/transitions/](src/components/transitions/) | Shared crops, hand selection and the title where a future portfolio can begin |
| [src/components/particle-portrait/](src/components/particle-portrait/) | Procedural geometry, worker, local image sampler, Three.js renderer and Canvas 2D fallback |
| [src/components/layout/](src/components/layout/), [src/styles/](src/styles/) | Navigation, native dialogs, controls, color tokens and typography |
| [src/data/](src/data/) | Shared profile type, display order and independent Asrith and Sushanth records |
| [assets/](assets/), [src/assets/](src/assets/), [public/](public/) | Source materials, masks, private-input folders, prepared assets, temporary studies, archive mark and font licenses |
| [scripts/](scripts/) | Rebuild hand crops and capture the production views |
| [tests/](tests/), [playwright.config.ts](playwright.config.ts) | Browser interaction, visual bounds, accessibility, gesture and portrait-input checks |
| [package.json](package.json), [package-lock.json](package-lock.json), [tsconfig.json](tsconfig.json), [vite.config.ts](vite.config.ts), [.gitignore](.gitignore) | Commands, locked packages, build configuration and exclusions |
| [docs/](docs/) | Verification report and 19 reference screenshots |

### Rendering and motion

One sticky stage tracks the opening and a second scroll distance that exists only while a developer is selected. Reversing past the selector removes that extra space. The foreground hand, sculpture and incoming title follow different curves. Changing orientation rebuilds the timelines at the same relative progress.

A worker samples two seeded sculptural surfaces after scrolling starts. If the worker is unavailable, the same generator runs locally. Both busts share a Three.js renderer and orthographic camera. Each has its own shader exposure, light cone and point motion. The renderer loads only when WebGL 2 and motion are available. The portrait loop caps pixel ratio at 1.75 and targets 30 frames per second. It pauses while outside the scene or behind a dialog.

The two [temporary studies](src/assets/portraits/temporary/studies.ts) are anonymous forms. The [profile type](src/data/profile.ts) allows each person to switch independently to a local photo cutout while preserving the procedural fallback.

## Repeat the checks

Install the Playwright browsers once for this version of the project.

```sh
npx playwright install chromium webkit firefox
npm test
npm run screenshots
```

- `npm run typecheck` checks application, test and configuration types.
- `npm test` builds the site, launches a production preview on loopback port 4178 and runs Playwright. One separate Chromium test starts a local Vite server for the photo adapter.
- `npm run screenshots` rebuilds the site and refreshes [docs/screenshots/](docs/screenshots/) with Chromium.
- `npm run artwork` regenerates the two masked WebPs from the archived JPEG and the SVG masks. It verifies fully opaque and transparent pixels in each output.

## Next milestone

Use the two title plates as the entry points for personal introductions. Collect approved photos, professional descriptions, short introductions and any public links from each developer before adding that content. Project imagery can wait until the exhibition milestone.
