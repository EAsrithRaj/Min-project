# Private photograph input

No personal photos have been supplied. The entrance currently uses two anonymous particle studies. A developer can switch to a photograph independently of the other.

The optional About image uses the separate `photograph` field in the [profile configuration](../../docs/content.md). It can use a conventional opaque photo. The `portrait` field below controls the particle treatment and needs a cutout with a transparent background.

## Prepare a portrait

1. Obtain an approved, well-lit head-and-shoulders photograph of each person. A plain background makes masking easier. For an inward-facing pose, Sushanth looks right and Asrith looks left.
2. Keep any originals in this directory or separate private storage. Git ignores files placed here, and Vite denies direct development requests to the directory. The production app imports only prepared files.
3. Mask the background and keep some clear space around the hair and shoulders. Export the approved, metadata-free cutout as a local WebP or PNG with transparent pixels. Put only a version cleared for public display in `src/assets/portraits/approved/`. The browser can access that derivative.
4. Update the portrait field in the appropriate profile record. Leave its existing hand and side unchanged.

For [Asrith](../../src/data/asrith/index.ts), add the image import and replace the current portrait field with the one shown below.

```ts
import image from '../../assets/portraits/approved/asrith.webp?no-inline'
```

```ts
portrait: { kind: 'photograph', src: image, fallback: resting },
```

For [Sushanth](../../src/data/sushanth/index.ts), import `sushanth.webp?no-inline` and use `fallback: rising`. Keep the existing study imports for both records.

## What the conversion does

[The sampler](../../src/components/particle-portrait/photograph.ts) reads the alpha mask and brightness in the browser. It turns visible pixels into a shallow point relief. A single photograph supplies no true 3D surface measurements. The system does not generate hidden facial geometry. Unreadable images, opaque backgrounds, cross-origin URLs or too few usable samples return the corresponding procedural study. A missing file referenced by a static import must be restored or removed before building.

Run `npm test` and `npm run screenshots` after switching. Inspect both spotlight states, both title compositions and the static fallback. Check that each developer approves the likeness and framing before publishing.
