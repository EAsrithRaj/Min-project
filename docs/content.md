# Editing the two portfolios

Use the profile file for personal information and the project file for exhibition cards. Each person has an independent collection. Changes appear in the local preview while `npm run dev` is running.

| Developer | Profile and contact | Project records | Direct preview path |
| --- | --- | --- | --- |
| Asrith | [index.ts](../src/data/asrith/index.ts) | [projects.ts](../src/data/asrith/projects.ts) | `/?profile=asrith` |
| Sushanth | [index.ts](../src/data/sushanth/index.ts) | [projects.ts](../src/data/sushanth/projects.ts) | `/?profile=sushanth` |

The [shared types](../src/data/profile.ts) describe all fields. The [display order](../src/data/index.ts), `id`, `hand` and `side` connect each person to the right entrance scene. Leave those in place when updating content.

## Current content

Both professional titles are **Engineer**. Asrith’s interest is **Formula 1**. Sushanth’s is **Video games**. Each title and contact area uses that person’s supplied GitHub, LinkedIn and email address.

The illuminated busts are anonymous. Neither developer has supplied a biography, photograph, skills, education, employment history, project record, project preview or CV. Those fields are empty. Each exhibition intentionally has three numbered **Reserved** spaces. The sculptures inside those frames are decorative. No profile claims credit for them.

## Fill a profile

Only add material the developer has approved for public use. A hidden field can still appear in the JavaScript bundle. Keep sensitive drafts and unapproved files outside the application.

| Field | How to fill it |
| --- | --- |
| `introduction` | Short text below the name and before the exhibition. Leave `''` to omit it. |
| `about` | Approved biography. Paragraph breaks are preserved. |
| `photograph` | An optional `{ src, alt }` image for About. An approved photo or text makes About visible. |
| `portrait` | The separate particle source. Follow the [portrait instructions](../assets/photographs/README.md) to use a cutout. Each person can retain the anonymous bust independently. |
| `skills` | An array of `{ category, items }`. Use an array of skill names for `items`. Empty groups disappear. |
| `experience` and `education` | Two independent arrays in display order. Each entry needs `title` and may include `organization`, `period` and `description`. |
| `interests` | An array of `{ name, illustration, description }`. Only the name is required. The local illustrations are `flag` and `controller`. |
| `contact` | Supply `github` and `linkedin` as full HTTPS profile URLs and `email` as a plain address. The application builds the `mailto:` link. |
| `cv` | An imported local PDF. Leave `null` until the developer approves a public résumé. |

Blank text, empty collections and absent files have no visible section or download control. The Index on each title lists only the sections that are present.

## Add a project

Open the correct `projects.ts`. Each object in `projects` occupies one position in the grid. The first object lists all ten editable fields. Copy it over a blank `{}` to fill another position.

**A card displays project details only when both `title` and `contribution` contain text.** Confirm the person’s role before filling these. Until then, its preview and links remain hidden. Use `{}` for an additional reserved slot, remove a record to remove its card or use `[]` to hide the entire exhibition.

| Field | Content |
| --- | --- |
| `title` | Confirmed project name |
| `thumbnail` | Local image with `src` and meaningful `alt` text. A landscape crop near 4∶3 fits the frame. |
| `description` | Short description approved for release |
| `category` | Project category |
| `year` | Year or date range as text |
| `technologies` | List of confirmed technology names |
| `contribution` | What this individual did on the project |
| `liveUrl` | HTTPS address of the deployed site |
| `githubUrl` | HTTPS GitHub repository address with owner and repository |
| `caseStudyUrl` | HTTPS address or an existing local path beginning with a single slash |

Optional details disappear when blank. A missing preview uses a decorative study. Link validation checks format and destination rules. Open each destination to confirm availability and ownership before publication.

## Add approved files

Use [public portrait derivatives](../src/assets/portraits/approved/), [project previews](../src/assets/projects/) and [public CVs](../src/assets/cvs/) for the final files. Original photos and project captures have [separate storage](../assets/README.md). A file under `src/assets` can be served by the development server. An imported file can ship in the public build.

Once the files exist, these are example imports from either developer’s data folder. Replace the filenames with the corresponding public files.

```ts
// index.ts
import photo from '../../assets/portraits/approved/about.webp?no-inline'
import cv from '../../assets/cvs/resume.pdf?no-inline'
```

Set `photograph` to `{ src: photo, alt: '…' }` with a real description, and change `cv: null` to `cv`. The browser proposes a filename such as `Asrith-CV.pdf`.

```ts
// projects.ts
import preview from '../../assets/projects/preview.webp?no-inline'
```

Set the matching `thumbnail` to `{ src: preview, alt: '…' }` with a description of the actual screen. The `?no-inline` suffix keeps the file separate from the code. A static import must point to a file on disk. Remove the import and clear the field if a file is withdrawn.

## Check an edit

1. Open the direct preview and the shared entrance. Check the selected name, card attribution and footer address.
2. Open the Index and review both desktop and mobile layouts. Try the links, download the PDF and check the correct file opens.
3. Run `npm test` and `npm run screenshots`. Review the [verification guide](verification.md) and refreshed images before sharing the site. Changes to verified names, contact details or interests also require updating the corresponding expectations in [the content tests](../tests/content.spec.ts) and [browser tests](../tests/entrance.spec.ts).
