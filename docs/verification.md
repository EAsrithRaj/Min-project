# Entrance review

**22 December 2026 · 60 tests passed · 19 screenshots**

[Run the application and explore the code](../README.md) · [Artwork register](../assets/README.md) · [Photo preparation](../assets/photographs/README.md)

The entrance runs from the first view of the fresco through either developer’s name. No project gallery or personal sections have been built. The two illuminated forms are anonymous procedural sculptures.

![The two choices, with Sushanth on the left and Asrith on the right](screenshots/desktop-selection.jpg)

## Visual review

These Chromium screenshots come from the production build. Open an image for the full frame. The intermediate views capture native scroll positions. Individual particles vary slightly between captures.

| Scene | Desktop · 1440 × 900 | Laptop · 1280 × 800 | Phone · 390 × 844 |
| --- | --- | --- | --- |
| Opening | [Hands and title](screenshots/desktop-opening.jpg) | [Hands and title](screenshots/laptop-opening.jpg) | [Portrait framing](screenshots/mobile-opening.jpg) |
| Recession | [Hands recede and sculptures emerge](screenshots/desktop-recession.jpg) | — | — |
| Selection | [Both sculptures](screenshots/desktop-selection.jpg) | [Without WebGL](screenshots/laptop-fallback.jpg) | [Touch choices](screenshots/mobile-selection.jpg) |
| Lighting and credits | [Sushanth in focus](screenshots/desktop-spotlight.jpg) | [Artwork information](screenshots/laptop-artwork.jpg) | — |
| Asrith | [Adam reaches right](screenshots/desktop-asrith-guide.jpg) · [Travel left](screenshots/desktop-asrith-passage.jpg) · [Title](screenshots/desktop-asrith-title.jpg) | — | [Adam](screenshots/mobile-asrith-guide.jpg) · [Title](screenshots/mobile-asrith-title.jpg) |
| Sushanth | [God reaches left](screenshots/desktop-sushanth-guide.jpg) · [Travel right](screenshots/desktop-sushanth-passage.jpg) · [Title](screenshots/desktop-sushanth-title.jpg) | — | [God](screenshots/mobile-sushanth-guide.jpg) · [Title](screenshots/mobile-sushanth-title.jpg) |

### Directional compositions

| Asrith | Sushanth |
| --- | --- |
| ![Adam’s hand entering from the left beside Asrith](screenshots/desktop-asrith-guide.jpg) | ![God’s hand entering from the right beside Sushanth](screenshots/desktop-sushanth-guide.jpg) |
| ![Asrith’s name appears on the right](screenshots/desktop-asrith-title.jpg) | ![Sushanth’s name appears on the left](screenshots/desktop-sushanth-title.jpg) |

The hand crops preserve their original orientations. On portrait screens the chosen bust moves to the center and the name appears below. The user can reverse either path with native scrolling or return using the controls.

## Verification

A clean `npm ci`, artwork regeneration, TypeScript check and Vite production build succeeded. The regenerated crops and clean production files matched the corresponding workspace builds byte for byte. The full source JPEG, private input folder, documentation and test fixtures are absent from `dist/`.

| Playwright project | Viewport | Passed |
| --- | --- | ---: |
| Chromium desktop | 1440 × 900 | 13 |
| Chromium laptop | 1280 × 800 | 12 |
| Chromium touch, 3× device scale | 390 × 844 | 12 |
| WebKit touch, 2× device scale | 390 × 844 | 11 |
| Firefox desktop | 1440 × 900 | 12 |
| **Total** | | **60** |

- The [entrance checks](../tests/entrance.spec.ts) covered local loading, scroll recession, reveal, both profile positions, hover and keyboard lighting, both guide hands, direction of travel, title placement, focus recovery, replay, dialog dismissal and the index. No application console errors, uncaught page errors, HTTP errors or external resource requests were recorded in these runs.
- The [wheel tests](../tests/wheel.spec.ts) verified rapid reverse scrolling. The [touch test](../tests/swipe.spec.ts) used Chromium touch events for vertical swipes and taps through both paths. Additional viewport changes included 844 × 390, 390 × 844 and 768 × 1024.
- Reduced motion retained visible content while the still sculpture changed position. Disabling WebGL before loading preserved both paths. Losing the context after rendering restored the static sculptures and left navigation usable.
- Automated axe checks found no WCAG 2.0 or 2.1 A/AA violations in the opening, artwork dialog, index, selector or Asrith title across the five configurations. This covers 25 scans. A manual screen reader review remains advisable.
- The [portrait adapter check](../tests/portrait-source.spec.ts) used the existing masked hand crop as a nonpersonal input. It produced finite points with depth at both densities. Opaque and undecodable inputs returned the original study. The check also confirmed that the development server denied a direct request to the private photo folder.
- The two studies generated approximately 34,000 particles each at desktop density and 13,500–13,900 at compact density. The Canvas 2D projections use the same geometry. Only the active WebGL renderer animates the points.

## Remaining limitations and next milestone

- Phone testing used browser emulation. Check scrolling, the address bar and rendering cost on physical iOS and Android devices before publication.
- The original fresco detail limits sharpness at large sizes. Its JPEG has no transparency. The two generated WebPs contain verified alpha masks.
- Real likenesses have not been evaluated. Each developer needs an approved head-and-shoulders portrait and a transparent cutout for the point treatment. Keep full-resolution originals for later personal sections. Photo sampling uses brightness for shallow depth.
- The recommended next milestone is the two personal introductions, based on approved photographs, professional descriptions, brief biographies and links. Genuine project images and case-study material can follow with the exhibition.
