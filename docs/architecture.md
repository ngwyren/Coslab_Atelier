# How the site is built

A static site: `index.html` loads plain scripts in order and they all hang their parts on one
object, `window.CL`. There is no build step and no framework. Routes are hashes (`#/editor`).

## Where things are

| Folder | What lives there | Reads from |
| :--- | :--- | :--- |
| `js/i18n/` | `i18n.js` (`t('key')`, language switch) and one dictionary per language | — |
| `js/core/` | Helpers every page uses: `utils` (`CL.h` builds elements, `CL.clamp`…), `api` (every call to a server), `store` (all the browser keeps: designs, draft, settings), `ui` (toasts, dialogs), `nav`, `icons`, `slide-pill` (the sliding highlight in switches), `community` (Archive uploads), `config` | i18n |
| `js/data/` | Fixed data: containers and their print areas, models, Archive templates, fonts, Pantone colours | core |
| `js/render/` | Pictures of a design: `lipstick-svg` (the 2D drawing), `preview3d` (live 3D), `hq-render` (studio render, Archive recipe), `exporter` (PNG, JPG, SVG, PDF), `box` (the paper box: die, artwork, print file, 3D box), `logo-vector` (redraws a logo as vectors) | data |
| `js/components/` | `pantone-picker` (colour list, copy and bookmark buttons), `shape-carousel` (the twelve shapes as a row of photos: the Design page and step 01 of the Studio), `flight` (the lipstick carried between its Archive card and the Studio), `footer` | data |
| `js/studio/` | Parts of the Studio that stand on their own: `fit` (sizes and places of text and logos in the print area), `fields` (number boxes, sliders), `box-stage` (the sheet that folds into the box), `box-panel` (its controls), `shape-photos` (step 01: takes the photos of the row), `first-paint` (draws each kind of thing once ahead, for a new browser; the Studio itself on the pages that lead to it), `leave-dialog`, `tour` | core, data |
| `js/pages/` | One file per page; each sets `CL.pages.<name> = { render(container, ctx) }` and `render` returns a clean-up function | everything above |
| `js/app.js` | Router (`ROUTES`), page change, header | pages |
| `css/` | `tokens` (colours, sizes, easing) → `base` (type, buttons, dialogs) → `layout` (header, footer) → `pages`, `home`, `editor` → `dark` (dark theme last) | — |

Load order in `index.html` follows this table from top to bottom: a file only uses what is above it.

### File by file

| File | What to open it for |
| :--- | :--- |
| `index.html` | Script and style list with their `?v=` stamps, the CSP, the page shell |
| `sw.js` | Offline copy: keeps every file with `?v=` on the device |
| `js/core/config.js` | Addresses of the two servers (`archiveApi`, `renderApi`); empty means off |
| `js/core/api.js` | `CL.api`: every call to a server, and the only file that makes one ([`backend.md`](backend.md)) |
| `js/core/utils.js` | `CL.h` (build an element), `CL.clone`, `CL.clamp`, `CL.color` (hex, mix, contrast) |
| `js/core/store.js` | `CL.store`: saved designs (promises, so a server can take over), the Studio draft, settings, bookmarked colours, what a tab remembers. The only file that touches localStorage and sessionStorage |
| `js/core/design-safe.js` | `CL.safeDesign`: cleans any design read from storage or from the server |
| `js/core/community.js` | The shared Archive: send, list, open one full design |
| `js/core/ui.js` | Toasts, menus, dialogs, the export dialog |
| `js/core/nav.js`, `slide-pill.js`, `icons.js` | Menu, the sliding switch highlight, the icon set |
| `js/data/containers.js`, `models.js` | Container sizes, print areas, catalogue specs |
| `js/data/templates.js` | The Archive's ready-made designs (`SAMPLES`) |
| `js/data/pantone.js`, `fonts.js` | Colour list, fonts |
| `js/render/lipstick-svg.js` | The 2D drawing; colour fades used by every view (`fadeColour`, `CLEAR_INK`) |
| `js/render/preview3d.js` | Live 3D view |
| `js/render/hq-render.js`, `bvh-worker.js` | Studio render (path traced), the quick and flat fallbacks |
| `js/render/light.js`, `parsers.js`, `parse-worker.js` | Work done off the page: the studio light of a render, the model and font files |
| `js/render/booth.js`, `photo-worker.js` | Pictures by the 3D view's renderer: the camera, and the worker that takes those of step 01 off the page |
| `js/render/exporter.js` | PNG, JPG, SVG, PDF files |
| `js/render/outline.js` | `CL.outline`: the lettering of an SVG file as outlines. Loaded with the first SVG saved (`CL.loadOutline`), with `js/data/font-files.js`, the list of whole font files that `tools/font-files.mjs` writes |
| `js/render/print-guide.js` | The print guideline: the page of the PDF the printer works from, 480 × 270 mm, 1:1 |
| `js/render/logo-vector.js` | Turns an uploaded logo into vectors |
| `js/pages/home.js`, `design.js`, `gallery.js`, `my-designs.js`, `admin.js` | Home, shape picker, Archive, Saved, Archive review (owner only) |
| `js/pages/editor.js` | The Studio (see below) |
| `server/community-worker/` | Server for the shared Archive (Cloudflare Worker + KV); README says how to put it up |
| `server/render-worker/` | Server for AI renders (Cloudflare Worker); README says how to put it up |
| `server/local.mjs` | The site and the Archive server together on this computer: `node server/local.mjs` |
| `tools/`, `tests/` | Checks (see the last section) |
| `docs/archive-renders.md` | How the Archive pictures are made |
| `vendor/` | Third-party code, unchanged: three.js, the path tracer, jsPDF |

## The Studio (`js/pages/editor.js`)

One `render()` builds the page. Its parts share the design and what is on show (step, part,
selected layer, zoom), so they stay in one file, in the order of the table of contents at its top
(sections are headed `N. Title`). The parts that need none of that shared state are in `js/studio/`;
the geometry of a layer (largest size that fits, Small/Medium/Large, Top/Middle/Bottom) is
`CL.studio.fit`, which takes the container and the layer and touches nothing else.

- Step 01, Shape, shows the customer's own design on all twelve shapes. `shape-photos` takes the pictures with
  `CL.photoBooth` (`js/render/hq-render.js`, the 3D view's renderer, in a worker where the browser can): beforehand, again after
  each change of the design; a shape whose picture is still to come is not in the row yet. (The empty containers of
  `assets/models/photos` are the Design page's.) `shape-carousel` moves them; it knows nothing of the design.
- Between the stage and step 01 the lipstick itself carries over: `onStage` in `editor.js` hands the row the 3D view's own
  canvas, and the row moves it into the photo, or back.
- A change to the design: change `design`, then `pushHistory()` (undo step + saves the draft),
  then `render2DCanvas()` and, if the panel shows it, `renderStepPanel()`.
- `renderStepPanel()` draws the panel anew. In it, change first and measure after: whatever reads a size between two
  changes lays the whole panel out once more (`CL.slidePills()`, then `placeFonts`, scroll and focus). The list of
  fonts is made once and kept (`fontPicker`).
- 2D, the blend bar, 3D and the studio render must look the same: colours and fades come from
  `js/render/lipstick-svg.js` (`fadeColour`, `CLEAR_INK`) for all of them.

## Rules the code keeps

- **Cache stamps.** Every `<script>` and `<link>` in `index.html` has `?v=N`. Raise N for each file
  you change, or visitors keep the old copy. The Studio's own scripts (`js/pages/editor.js`,
  `js/studio/*`, `hq-render.js`, `logo-vector.js`, `pantone-picker.js`) are not in `index.html`:
  they load when the Studio first opens, and their list and stamps are `STUDIO` in `js/app.js`.
  The 3D view and the export (`parsers.js`, `preview3d.js`, `print-guide.js`, `exporter.js`) come before the
  first picture or file is made: `MAKER` there, and `await CL.loadMaker()` before using `CL.exporter` or
  `CL.Preview3D` outside the Studio. The languages besides Vietnamese and English have theirs in
  `js/i18n/i18n.js` (`FILES`).
  `sw.js` keeps every file with `?v=` on the visitor's device for good, so a changed file whose
  stamp was not raised stays old there.
- **Scripts in `index.html` carry `defer`.** The CSP `<meta>` turns off the browser's look-ahead loading:
  without `defer` the scripts download one after another (a first visit showed an empty page for 6 to 8 s).
- **The first screen waits for nobody else.** Nothing from another address may hold it up: a stylesheet of
  Google's in `index.html` without `media="print" data-async-css` left the page empty wherever Google was
  slow or blocked. The page's own face has its rules in `css/tokens.css`; `css/editor.css` comes beside the
  page, and every page but Home waits for it (`dressed` in `js/app.js`).
- **Text.** No words in code: every visible string is a key in `js/i18n/en.js`. A language that lacks
  a key shows the English one; `tools/check-i18n.js` lists what each language still lacks.
- **Motion.** Transitions name the properties that change (never `transition: all`), on one family of curves:
  `--ease-move` from place to place, `--ease-touch` for a press and a card's flight, `--ease-out` for what comes in, `--ease-away` for
  what leaves, `--ease-fade` for a veil, a fading picture or a wipe, `ease` for a change of colour (`CL.curve(name)` in scripts). No curve of its own anywhere. A new
  animation gets its own `@media (prefers-reduced-motion: reduce)` rule next to it.
- **Dialogs** are opened through `CL.dialog(modal, onAway)` (`js/core/ui.js`): it closes the one before, keeps the
  keyboard inside, and calls `onAway` on Escape, a press beside it, or when the visitor leaves the page.
- **A press that is followed** (dragging, turning, resizing) uses `CL.follow(e, move, up)` (`js/core/utils.js`): it hears
  that one finger only, over the whole window, and takes its listeners away by itself.
- **A file is lettered in the page's own faces or not made.** `CL.exporter.fontCSS` throws when a font cannot be fetched;
  the export says so. What is only looked at (3D, render, box) catches it and draws a stand-in.
- **Comments** say why, not what: what the visitor sees, and what would go wrong otherwise.
- **Designs are not trusted.** A design is drawn by writing SVG markup as text, and designs come back
  from storage and from other people (the community Archive). Every design read from either goes
  through `CL.safeDesign` (`js/core/design-safe.js`) first: `CL.store` and `CL.community` do this, so
  a new way of loading designs must too. The community worker cleans designs by the same rules.
- **Content Security Policy** (the `<meta http-equiv>` at the top of `index.html`). Only the site's
  own scripts run: no `onclick="…"` attributes and no inline `<script>`, apart from the first one
  in `<head>`, allowed by its sha256 (it sets the theme before the first paint,
  marks a computer without a graphics card, and asks for the page once more when one of its own
  scripts or stylesheets was lost on the way). Change that script and the hash must change with it:
  `printf '%s' "<the script's text>" | openssl dgst -sha256 -binary | base64`. A worker on an address
  other than `*.workers.dev` must be added to `connect-src`.

## Checks

| Command (from the repo folder) | What it tells you |
| :--- | :--- |
| `python3 tools/check-css.py .` | CSS rules whose class no JS or HTML mentions (`--write` removes them) |
| `node tools/check-i18n.js .` | Translation keys no code uses, and keys a language is missing |
| `node tests/server.mjs` | Every address of the Archive server, with right and wrong requests |
| `cd tests && npm install` once, then the commands in `tests/README.md` | Browser checks on desktop, iPhone and iPad sizes |

The browser checks need the site running: `python3 -m http.server 8000` (or `node server/local.mjs`) in the repo folder.
