# Asset register

## Michelangelo, The Creation of Adam (detail)

- The painting is a fresco on the Sistine Chapel ceiling, Vatican City, circa 1511.
- [Wikimedia Commons file and licensing record](https://commons.wikimedia.org/wiki/File:Michelangelo_-_The_Creation_of_Adam.jpg) · [retrieved revision](https://commons.wikimedia.org/w/index.php?title=File:Michelangelo_-_The_Creation_of_Adam.jpg&oldid=1037905514) · [original JPEG](https://upload.wikimedia.org/wikipedia/commons/9/96/Michelangelo_-_The_Creation_of_Adam.jpg), retrieved 22 December 2026.
- Commons credits Michelangelo, identifies the image as a retouched detail from *Creación de Adán.jpg*, and lists MichelangeloArt as uploader on 2 February 2025.
- Commons marks the work [public domain](https://creativecommons.org/publicdomain/mark/1.0/) under PD-Art (PD-old-100-expired) and treats the faithful reproduction as public domain in the US. See its [jurisdiction-specific reuse notes](https://commons.wikimedia.org/wiki/Commons:Reuse_of_PD-Art_photographs).
- `artwork/original/creation-of-adam.jpg` is unchanged. It measures 3760 × 2843 px, 6,233,047 bytes. SHA-1 from Commons, checked on download, is `e8baa0fc94a4e19b56eda2ce4719ddface42d011`.
- The original has **no alpha channel**. The two masks in `artwork/processed/` trace the arms in a 1100 × 340 region starting at (900, 1180). Run `npm run artwork` to apply masks, print toning and fine grain. The script verifies both opaque and transparent pixels in each derived WebP in `src/assets/hands/`. These are temporary, hand-traced crops. Native detail is limited by the source.
- The entrance pairs the two crops. Asrith uses Adam on the left reaching right. Sushanth uses God's hand on the right reaching left. Both preserve the painting's orientation. Vite bundles only the small crops. No request to Wikimedia is needed in the application.

## Photo portraits

Asrith’s [particle data](../public/portraits/asrith.points) comes from the large front photograph on his multi-view sheet. The [offline sampler](../scripts/prepare-portrait.mjs) cropped the top 1,086 × 1,125 pixels and removed the backdrop. The chooser and profile share 15,900 samples. Compact screens draw the first 7,200, with sizes computed for the wider spacing. The original and review images stay in [private storage](photographs/README.md).

## Sculpture files

The original Asrith sculpture is archived outside the build. Sushanth still uses his existing GLB for the chooser and profile. Asrith's face and frames were fitted from manually marked points on his supplied views. Sushanth's fit used facial landmarks detected locally and manually checked correspondences across views. The likenesses are artistic reconstructions. The photographs and reference boards stay out of the build.

Both fits use the scan-derived face basis from [USC ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit/tree/da5f95a607f5e6b37755b38d3385d7f2853732e5), copyright 2020 USC Institute for Creative Technologies, under the [MIT license](../public/licenses/ICT-FaceKit-MIT.txt). The license is also embedded in each GLB. Each fit uses its own shape coefficients, camera alignment and facial refinements. Hair, facial relief, drapery, clasps and pedestals were modeled for this project. Blender exported the geometry with vertex color, normals and sampling weights. The files use meshopt compression and quantized positions.

| Model | Triangles | File size | Distinguishing details |
| --- | ---: | ---: | --- |
| [Asrith · archived](portraits/archive/asrith-bust.glb) | 273,804 | 1,605,896 bytes | Swept curls, glasses, rosette clasp |
| [Sushanth](../public/models/sushanth-bust.glb) | 236,372 | 1,382,080 bytes | Cropped waves, moustache, laurel clasp |

The supplied dot portrait informed the loading circle, assembly and light motion. The site contains no character model, texture or remote resource from that example.

## People and projects

Asrith and Sushanth supplied names, the professional title Engineer, contact links and one personal interest each. Public About photos, CVs and project images remain open. See [the editing guide](../docs/content.md) for the profile and project records.

| Location | Purpose |
| --- | --- |
| [Photograph inputs](photographs/) and [project inputs](project-imagery/) | Private originals. Git ignores inputs and Vite denies direct requests to those folders. |
| [Particle portraits](../public/portraits/) | Derived positions, brightness, relief and dot sizes |
| [Bust models](../public/models/) | Sushanth’s existing sculpture and particle source |
| [Approved portrait files](../src/assets/portraits/approved/) | Optional public About photos |
| [Project previews](../src/assets/projects/) and [CVs](../src/assets/cvs/) | Final public images and PDF downloads |
| [Portfolio artwork](../src/assets/portfolio/) | Decorative local WebP renders for the reserved slots and the two interests |

## Portfolio artwork

The [Blender script](../scripts/art/render.py) creates three abstract forms from geometry, a chequered flag for Formula 1 and an unbranded controller for Video games. These are original illustrations. The reserved frames contain no project screenshots. The flag and controller represent only the supplied interests.

The three original ornaments measure 960 × 960 and the two interest illustrations measure 1440 × 1440. The application uses the committed WebPs. Blender is optional. To reproduce the renders from the repository root with Blender 5.3 and its executable on your path, run the following commands.

```sh
STUDY_SIZE=960 STUDY_SAMPLES=18 blender --background --factory-startup --python-exit-code 1 --python scripts/art/render.py -- orbit column shell
STUDY_SIZE=1440 STUDY_SAMPLES=15 blender --background --factory-startup --python-exit-code 1 --python scripts/art/render.py -- flag
STUDY_SIZE=1440 STUDY_SAMPLES=19 blender --background --factory-startup --python-exit-code 1 --python scripts/art/render.py -- controller
node scripts/art/pack.mjs
```

Intermediate PNGs stay in `.cache/profiles/renders/`. The [packing script](../scripts/art/pack.mjs) checks for an alpha channel before compressing the public WebPs.

## Typography

Locally bundled Instrument Serif, Inter and IBM Plex Mono come from Fontsource 5.3.2 (Inter, IBM Plex Mono) and 5.3.1 (Instrument Serif). The Latin WOFF2 files in `src/assets/fonts/` are preloaded by the opening. The SIL Open Font License texts for each are included in `public/licenses/`.
