# Asset register

## Michelangelo, The Creation of Adam (detail)

- The painting is a fresco on the Sistine Chapel ceiling, Vatican City, circa 1511.
- [Wikimedia Commons file and licensing record](https://commons.wikimedia.org/wiki/File:Michelangelo_-_The_Creation_of_Adam.jpg) · [retrieved revision](https://commons.wikimedia.org/w/index.php?title=File:Michelangelo_-_The_Creation_of_Adam.jpg&oldid=1037905514) · [original JPEG](https://upload.wikimedia.org/wikipedia/commons/9/96/Michelangelo_-_The_Creation_of_Adam.jpg), retrieved 22 December 2026.
- Commons credits Michelangelo, identifies the image as a retouched detail from *Creación de Adán.jpg*, and lists MichelangeloArt as uploader on 2 February 2025.
- Commons marks the work [public domain](https://creativecommons.org/publicdomain/mark/1.0/) under PD-Art (PD-old-100-expired) and treats the faithful reproduction as public domain in the US. See its [jurisdiction-specific reuse notes](https://commons.wikimedia.org/wiki/Commons:Reuse_of_PD-Art_photographs).
- `artwork/original/creation-of-adam.jpg` is unchanged. It measures 3760 × 2843 px, 6,233,047 bytes. SHA-1 from Commons, checked on download, is `e8baa0fc94a4e19b56eda2ce4719ddface42d011`.
- The original has **no alpha channel**. The two masks in `artwork/processed/` trace the arms in a 1100 × 340 region starting at (900, 1180). Run `npm run artwork` to apply masks, print toning and fine grain. The script verifies both opaque and transparent pixels in each derived WebP in `src/assets/hands/`. These are temporary, hand-traced crops. Native detail is limited by the source.
- The entrance pairs the two crops. Asrith uses Adam on the left reaching right. Sushanth uses God's hand on the right reaching left. Both preserve the painting's orientation. Vite bundles only the small crops. No request to Wikimedia is needed in the application.

## People and projects

The only supplied identity information is the two first names and the shared role of developer. The procedural sculptures are anonymous studies. No resemblance to the developers is intended. No photographs, project artwork or other personal data have been supplied. Keep unprocessed originals in the non-public directories below.

- `assets/photographs/` for future private photo input, excluded from version control.
- `assets/project-imagery/` for project files in later milestones.
- `src/assets/portraits/temporary/` for the replaceable sculpture definitions.

## Typography

Locally bundled Instrument Serif, Inter and IBM Plex Mono come from Fontsource 5.3.2 (Inter, IBM Plex Mono) and 5.3.1 (Instrument Serif). The Latin WOFF2 files in `src/assets/fonts/` are preloaded by the opening. The SIL Open Font License texts for each are included in `public/licenses/`.
