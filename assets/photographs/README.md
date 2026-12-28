# Portrait sources

Keep full photo sheets, crops and comparison images in this directory. Git ignores everything here except this file, and Vite denies direct requests to this directory. The [asset register](../README.md) lists the active portraits and the archived sculpture.

## Asrith’s photo portrait

Save the multi-view sheet here as `asrith-sheet.png` and run the following command from the project root.

```sh
npm run portrait -- asrith
```

An optional second argument accepts a path to a private source file. The [offline sampler](../../scripts/prepare-portrait.mjs) finds the horizontal divider, takes the top exposure, removes the connected neutral background and fades the shoulders. It uses photographic brightness and contrast to distribute particles. The relief value provides shallow screen-space parallax.

The only public output is [asrith.points](../../public/portraits/asrith.points). The 12-byte header starts with `DAP1`. Four little-endian unsigned 16-bit values follow in order, giving the width, height, desktop count and mobile count. Each 8-byte record contains two normalized 16-bit coordinates, then one byte each for brightness, relief, desktop diameter and mobile diameter. Mobile draws the first 7,200 of the 15,900 samples. Divide each diameter byte by 12,750 to obtain its fraction of the crop height.

The chooser and profile both use the same buffer. Check the glasses, eyes, curls and shoulder fade against the original before approving another portrait. Review images containing any part of the photo belong here, outside the public build.

## Sushanth’s existing bust

1. Export a self-contained GLB with the face looking toward +Z, Y up and the full bust centered vertically between −1 and +1. Include normals and linear vertex colors for the stone and contact shading. Meshes may be separate or joined.
2. The optional scalar vertex attribute `_DENSITY` weights potential samples. The current models assign zero to the foot and hidden surfaces, and give extra weight to facial features. A replacement without the attribute uses front-facing normals. The loader supports meshopt compression and quantized positions.
3. The remaining bust path is set by `portrait` in [Sushanth’s profile](../../src/data/sushanth/index.ts). Keep the hand and side unchanged. Both the selector and the particle worker use this path.
4. Check the selector, guide and profile on desktop and phone. Verify the still view with motion disabled. Run `npm run build` and `npx playwright test tests/portrait-source.spec.ts --project=desktop`.

## Optional About photo

Only publish a separate photo after approval. Remove embedded metadata and place the prepared image in [approved portraits](../../src/assets/portraits/approved/). The `photograph` field controls the About image independently of the particle portrait. See the [editing guide](../../docs/content.md).
