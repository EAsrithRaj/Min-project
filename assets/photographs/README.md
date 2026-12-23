# Portrait sources

The reference sheets were used locally to fit each sculpture. Keep original photographs and future likeness references private. Git ignores files in this directory and Vite denies browser access to it. The browser loads only the [two sculpture files](../../public/models/). The [asset register](../README.md) records the face basis, modeling work and license.

## Replacing a bust

1. Export a self-contained GLB with the face looking toward +Z, Y up and the full bust centered vertically between −1 and +1. Include normals and linear vertex colors for the stone and contact shading. Meshes may be separate or joined.
2. The optional scalar vertex attribute `_DENSITY` weights potential samples. The current models assign zero to the foot and hidden surfaces, and give extra weight to facial features. A replacement without the attribute uses front-facing normals. The loader supports meshopt compression and quantized positions.
3. Replace the corresponding file in `public/models/` or update `portrait` in [Asrith’s profile](../../src/data/asrith/index.ts) or [Sushanth’s profile](../../src/data/sushanth/index.ts). Keep the hand and side unchanged. Both the selector and the particle worker use this path.
4. Check the selector, guide and profile on desktop and phone. Verify the still view with motion disabled. Run `npm run build` and `npx playwright test tests/portrait-source.spec.ts --project=desktop`.

## Optional About photo

Only publish a separate photo after approval. Remove embedded metadata and place the prepared image in [approved portraits](../../src/assets/portraits/approved/). The `photograph` field controls the About image independently of the 3D bust. See the [editing guide](../../docs/content.md).
