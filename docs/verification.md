# Portfolio review

## Asrith’s photo portrait

The chooser draws a still [photo-derived portrait](../public/portraits/asrith.points). The profile uses the same positions and brightness values for the ring assembly, single sweep and cursor light. A Chromium capture confirmed that both views bind the same position buffer. Hovering changed the surrounding spotlight while the pixels in Asrith’s canvas column remained identical.

The production build passed. Asrith’s direct link fetched a single 127,212-byte point file without his previous GLB, a mesh decoder or a sampling worker. The build excludes the [private photo and review material](../assets/photographs/README.md). The chooser continues to use Sushanth’s existing sculpture pending visual approval of Asrith.

Twenty focused checks passed across Chromium desktop and phone, WebKit phone and Firefox desktop. These included a switch between 15,900 and 7,200 samples, reverse navigation, reduced motion, missing data and the canvas fallback. Phone checks used emulated viewports.

## Earlier sculpture review

The measurements and screenshots below document the previous two-sculpture version.

**24 December 2026 · 31 focused portrait checks passed**

[Edit profile and project data](content.md) · [Artwork register](../assets/README.md) · [Portrait preparation](../assets/photographs/README.md)

The selector shows solid sculptures of Sushanth and Asrith. On each title, the selected GLB supplies the geometry for a particle portrait. The sculptures are artistic reconstructions fitted to the supplied views. Reference photos stay outside the build. Each exhibition still contains three reserved cards.

## Portrait verification

Both [Asrith’s archived GLB](../assets/portraits/archive/asrith-bust.glb) and [Sushanth’s GLB](../public/models/sushanth-bust.glb) reopened in Blender 5.3 with six meshes, the expected face counts and the sampling weights intact. Three.js decoded both files. The TypeScript check and production build passed. The production GLBs match the source GLBs byte for byte.

| Browser | Focused checks passed |
| --- | ---: |
| Chromium desktop | 13 |
| Chromium phone | 10 |
| WebKit phone | 4 |
| Firefox desktop | 4 |

The [source checks](../tests/portrait-source.spec.ts) cover geometry, sampling, direct loading, assembly, return and a missing GLB. The [entrance checks](../tests/entrance.spec.ts) cover selection, navigation, reduced motion and the fallback paths. The phone configurations emulate touch and viewport size.

In a separate Chromium check, the chooser had no idle WebGL draws. The profile drew 66,000 points on desktop and 26,000 on compact screens. Assembly took 2.6 seconds, followed by a single diagonal sweep. Pointer movement changed both the head angle and the light. The Index paused animation. Returning to the selector released the point buffers and shader program.

## Individual portfolios

| Asrith | Sushanth |
| --- | --- |
| ![Asrith, Engineer, with the particle sculpture on the left](screenshots/desktop-asrith-title.jpg) | ![Sushanth, Engineer, with the particle sculpture on the right](screenshots/desktop-sushanth-title.jpg) |
| ![Three warm-toned reserved exhibition cards](screenshots/desktop-asrith-projects.jpg) | ![Three charcoal reserved exhibition cards](screenshots/desktop-sushanth-projects.jpg) |
| ![Formula 1 and a chequered flag](screenshots/desktop-asrith-interest.jpg) | ![Video games and an unbranded controller](screenshots/desktop-sushanth-interest.jpg) |
| [Desktop contact](screenshots/desktop-asrith-contact.jpg) · [Full mobile portfolio](screenshots/mobile-asrith-portfolio.jpg) | [Desktop contact](screenshots/desktop-sushanth-contact.jpg) · [Full mobile portfolio](screenshots/mobile-sushanth-portfolio.jpg) |

The two full mobile views use a 390 px wide browser tall enough to show the entire portfolio below the title. The standard phone frames below use a 390 × 844 viewport. Particle positions can vary slightly from frame to frame.

| View | Desktop · 1440 × 900 | Laptop · 1280 × 800 | Phone · 390 × 844 |
| --- | --- | --- | --- |
| Profile Index | [Section links](screenshots/desktop-portfolio-index.jpg) | — | [Section links](screenshots/mobile-portfolio-index.jpg) |
| Asrith | [Title](screenshots/desktop-asrith-title.jpg) | — | [Title](screenshots/mobile-asrith-title.jpg) · [Cards](screenshots/mobile-asrith-projects.jpg) · [Interest and contact](screenshots/mobile-asrith-interest.jpg) |
| Sushanth | [Title](screenshots/desktop-sushanth-title.jpg) | [Static portrait](screenshots/laptop-sushanth-title.jpg) · [Cards](screenshots/laptop-sushanth-projects.jpg) | [Title](screenshots/mobile-sushanth-title.jpg) · [Cards](screenshots/mobile-sushanth-projects.jpg) · [Interest and contact](screenshots/mobile-sushanth-interest.jpg) |

## Shared entrance

| Scene | Desktop · 1440 × 900 | Laptop · 1280 × 800 | Phone · 390 × 844 |
| --- | --- | --- | --- |
| Opening | [Hands and title](screenshots/desktop-opening.jpg) | [Hands and title](screenshots/laptop-opening.jpg) | [Portrait framing](screenshots/mobile-opening.jpg) |
| Recession | [Hands recede and sculptures emerge](screenshots/desktop-recession.jpg) | — | — |
| Selection | [Both sculptures](screenshots/desktop-selection.jpg) | [Without WebGL](screenshots/laptop-fallback.jpg) | [Touch choices](screenshots/mobile-selection.jpg) |
| Lighting and credits | [Sushanth in focus](screenshots/desktop-spotlight.jpg) | [Artwork information](screenshots/laptop-artwork.jpg) | — |
| Asrith | [Adam reaches right](screenshots/desktop-asrith-guide.jpg) · [Travel left](screenshots/desktop-asrith-passage.jpg) | — | [Adam](screenshots/mobile-asrith-guide.jpg) |
| Sushanth | [God reaches left](screenshots/desktop-sushanth-guide.jpg) · [Travel right](screenshots/desktop-sushanth-passage.jpg) | — | [God](screenshots/mobile-sushanth-guide.jpg) |

## Earlier portfolio checks, 23 December 2026

The full-suite results below describe the previous portfolio milestone. The personal bust update used the focused checks above.

A clean `npm ci`, local hand regeneration, TypeScript check and Vite production build succeeded. The regenerated hand crops and clean production files matched the workspace output byte for byte. The full source JPEG, raw input folders, documentation and test fixtures stay outside `dist/`.

| Playwright project | Viewport | Passed |
| --- | --- | ---: |
| Chromium desktop | 1440 × 900 | 22 |
| Chromium laptop | 1280 × 800 | 17 |
| Chromium touch, 3× device scale | 390 × 844 | 17 |
| WebKit touch, 2× device scale | 390 × 844 | 16 |
| Firefox desktop | 1440 × 900 | 17 |
| **Total** | | **89** |

- [Entrance and portfolio tests](../tests/entrance.spec.ts) checked reveal, reverse scrolling, independent spotlights, both directional guides, both title placements, keyboard focus, switching profiles, direct links, document titles, the Index, contact links and the reserved cards. The browser checks recorded no application console errors, uncaught page errors, HTTP errors or unexpected remote resource requests.
- [Wheel](../tests/wheel.spec.ts) and [touch](../tests/swipe.spec.ts) checks exercised native scrolling, rapid reversal, swipes and taps. Orientation checks included 844 × 390, 390 × 844 and 768 × 1024. The selected title and the end of a portfolio remained reachable across changes.
- Reduced motion kept the still projections and navigation available. Both paths also worked with WebGL disabled and after graphics context loss. Direct development requests to both private asset folders returned HTTP 403.
- Automated axe checks covered the opening, artwork dialog, shared Index, selector, Asrith’s title, portfolio Index and both profiles’ exhibitions, interests and contact sections. Five browser configurations and twelve states produced 60 scans with no reported WCAG 2.0 or 2.1 A/AA violations.
- [Content tests](../tests/content.spec.ts) checked the approved fields, link rejection, empty states and a standalone card with all ten fields. A separate temporary copy used neutral test labels, local decorative images and a test PDF. The profile Index showed eight available sections. One populated card and two reserved slots worked in development and production at 1440, 390 and 320 px widths. Both modes downloaded a byte-identical PDF with the expected filename. These inputs are absent from the real profiles.
- The [capture script](../scripts/capture.mjs) checks for blank screenshots and inspects the center of each fully visible reserved ornament. This caught a Chromium painting issue that a successful image decode alone missed.

## Public destinations

A separate touch check on the local preview activated all three links on the title and in the footer of each portfolio in both Chromium and WebKit. All 24 taps reached the intended destination attributes. The check intercepted the links before an external page or mail client opened.

The supplied [Asrith GitHub profile](https://github.com/EAsrithRaj) and [Sushanth GitHub profile](https://github.com/sushanth376) loaded publicly. The [Asrith LinkedIn URL](https://www.linkedin.com/in/asrith-raj-897558424) and [Sushanth LinkedIn URL](https://www.linkedin.com/in/sushanth-baikani-9a6aa13bb/) passed the domain and profile-path checks. LinkedIn blocked the public page checks with HTTP 999, so the live pages could not be independently confirmed. Both links retain the supplied spelling and trailing slash choice. The two email links were checked against their exact `mailto:` destinations. No email was sent.

## Remaining checks and content

- Browser emulation covered phone layouts. A physical iOS and Android review and a manual screen reader pass would complement the automated checks before publication.
- The original JPEG limits hand detail at large sizes. Only the derived hand crops have verified alpha masks. The developers can review the artistic likenesses against their reference sheets.
- The next content milestone is a confirmed project and individual contribution for each developer, with approved previews and links. Add introductions, About copy, optional About photos, grouped technical skills, education, experience and public CVs as the developers supply them.
