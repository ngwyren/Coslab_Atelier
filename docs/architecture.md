# How the site is built

A static site: `index.html` loads plain scripts in order and they all hang their parts on one
object, `window.CL`. There is no build step and no framework. Routes are hashes (`#/editor`).

## Where things are

| Folder | What lives there | Reads from |
| :--- | :--- | :--- |
| `js/i18n/` | `i18n.js` (`t('key')`, language switch) and one dictionary per language | — |
| `js/core/` | Helpers every page uses: `utils` (`CL.h` builds elements, `CL.clamp`…), `store` (designs, draft, settings in localStorage), `ui` (toasts, dialogs), `nav`, `icons`, `slide-pill` (the sliding highlight in switches), `community` (Archive uploads), `config` | i18n |
| `js/data/` | Fixed data: containers and their print areas, models, Archive templates, fonts, Pantone colours | core |
| `js/render/` | Pictures of a design: `lipstick-svg` (the 2D drawing), `preview3d` (live 3D), `hq-render` (studio render, Archive recipe), `exporter` (PNG, JPG, SVG, PDF), `logo-vector` (redraws a logo as vectors) | data |
| `js/components/` | `pantone-picker` (colour list, copy and bookmark buttons) | data |
| `js/studio/` | Parts of the Studio that stand on their own: `fields` (number boxes, sliders), `leave-dialog`, `tour` | core |
| `js/pages/` | One file per page; each sets `CL.pages.<name> = { render(container, ctx) }` and `render` returns a clean-up function | everything above |
| `js/app.js` | Router (`ROUTES`), page change, header | pages |
| `css/` | `tokens` (colours, sizes, easing) → `base` (type, buttons, dialogs) → `layout` (header, footer) → `pages`, `home`, `editor` → `dark` (dark theme last) | — |

Load order in `index.html` follows this table from top to bottom: a file only uses what is above it.

## The Studio (`js/pages/editor.js`)

One `render()` builds the page. Its parts share the design and what is on show (step, part,
selected layer, zoom), so they stay in one file, in the order of the table of contents at its top
(sections are headed `N. Title`). The parts that need none of that shared state are in `js/studio/`.

- A change to the design: change `design`, then `pushHistory()` (undo step + saves the draft),
  then `render2DCanvas()` and, if the panel shows it, `renderStepPanel()`.
- 2D, the blend bar, 3D and the studio render must look the same: colours and fades come from
  `js/render/lipstick-svg.js` (`fadeColour`, `CLEAR_INK`) for all of them.

## Rules the code keeps

- **Cache stamps.** Every `<script>` and `<link>` in `index.html` has `?v=N`. Raise N for each file
  you change, or visitors keep the old copy. The Studio's own scripts (`js/pages/editor.js`,
  `js/studio/*`, `hq-render.js`, `logo-vector.js`, `pantone-picker.js`) are not in `index.html`:
  they load when the Studio first opens, and their list and stamps are `STUDIO` in `js/app.js`.
  `sw.js` keeps every file with `?v=` on the visitor's device for good, so a changed file whose
  stamp was not raised stays old there.
- **Scripts in `index.html` carry `defer`.** The CSP `<meta>` turns off the browser's look-ahead loading:
  without `defer` the scripts download one after another (a first visit showed an empty page for 6 to 8 s).
- **Text.** No words in code: every visible string is a key in `js/i18n/en.js`. A language that lacks
  a key shows the English one; `tools/check-i18n.js` lists what each language still lacks.
- **Motion.** Transitions name the properties that change (never `transition: all`). A new
  animation gets its own `@media (prefers-reduced-motion: reduce)` rule next to it.
- **Comments** say why, not what: what the visitor sees, and what would go wrong otherwise.
- **The home film** has three copies in `assets/video/`: `hero-720.mp4` (portrait phones, a cut of
  the middle), `hero-1280.mp4` and `hero.mp4` (2048, very wide screens), each with a poster of its
  first frame. A new film needs all of them again, made the same way (the first frame as poster).
- **Designs are not trusted.** A design is drawn by writing SVG markup as text, and designs come back
  from storage and from other people (the community Archive). Every design read from either goes
  through `CL.safeDesign` (`js/core/design-safe.js`) first: `CL.store` and `CL.community` do this, so
  a new way of loading designs must too. The community worker cleans designs by the same rules.
- **Content Security Policy** (the `<meta http-equiv>` at the top of `index.html`). Only the site's
  own scripts run: no `onclick="…"` attributes and no inline `<script>`, apart from the first one
  in `<head>`, allowed by its sha256. Change that script and the hash must change with it:
  `printf '%s' "<the script's text>" | openssl dgst -sha256 -binary | base64`. A worker on an address
  other than `*.workers.dev` must be added to `connect-src`.

## Checks

| Command (from the repo folder) | What it tells you |
| :--- | :--- |
| `python3 tools/check-css.py .` | CSS rules whose class no JS or HTML mentions (`--write` removes them) |
| `node tools/check-i18n.js .` | Translation keys no code uses, and keys a language is missing |
| `cd tests && npm install` once, then the commands in `tests/README.md` | Browser checks on desktop, iPhone and iPad sizes |

Run the site first: `python3 -m http.server 8000` in the repo folder.
