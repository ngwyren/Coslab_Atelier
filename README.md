# COSLAB ATELIER

**Design your lip tint. We make it.**

An online studio for designing Korean lip tint packaging (OEM / ODM): pick a container, colour it, add your name and logo, then export files a factory can work from.

**Live site: [ngwyren.github.io/Coslab_Atelier](https://ngwyren.github.io/Coslab_Atelier/)**

## What you can do

- **Choose a shape** — 12 containers with real dimensions: six round (CL-SC01–06) and six square (CL-SS01–06).
- **Colour it** — cap and body separately, as solid, gradient, shimmer or clear plastic with the tint showing inside. Pantone codes included.
- **Add type and a logo** — set your brand name, or upload a PNG, SVG or JPG that fits itself to the print area.
- **Check it in 2D and 3D** — flat print layout, a 3D view you can turn, and a high-quality studio render.
- **Export** — PNG (transparent), JPG, editable SVG artwork, and a PDF production spec sheet.
- **Start from the Archive** — 134 finished lip tints and 12 paper boxes you can open and customise.
- **Design the box too** — a paper box that fits the container, as a print-ready die-cut file.
- **Save your work** — designs stay in your browser, with backup and restore.

Available in Vietnamese, English, Korean, Japanese, Chinese, French and Spanish, with light and dark themes.

On-screen colours are a reference only; confirm the final colour against a physical swatch or sample before production.

## Run it locally

No install and no build step. Serve the folder with any static server:

```bash
git clone https://github.com/ngwyren/Coslab_Atelier.git
cd Coslab_Atelier
python3 -m http.server 8000
```

Then open `http://localhost:8000`. With Node 22 or later, `node server/local.mjs` serves the site and the Archive server together at the same address.

## What's in the repo

| Path | Contents |
| :--- | :--- |
| `index.html` | The single page the site loads |
| `css/` | Styles, including the dark theme |
| `js/core/` | Helpers every page uses: elements, storage, toasts and dialogs, menu |
| `js/pages/` | Home, Design, Studio editor, Archive, Saved |
| `js/components/` | Colour picker, the row of shapes, the glass rim, the footer, the flight between an Archive card and the Studio |
| `js/studio/` | Studio parts that stand on their own: the box, shape photos, number boxes, leave dialog, tour |
| `js/render/` | 2D artwork, 3D preview, high-quality render, exports |
| `js/data/` | Containers, templates, fonts, Pantone colours |
| `js/i18n/` | The seven languages |
| `assets/` | 3D models, lighting, Archive and home images |
| `server/` | Two optional services: the shared Archive and AI renders (see their READMEs) |
| `docs/` | Start at `handoff.md`; how the site is built is in `architecture.md`, how a server connects in `backend.md` |
| `tools/`, `tests/` | Code checks, the Archive render kit, browser checks (see `tests/README.md`) |

## Contact

COSLAB (주식회사 코스랩) — Incheon, South Korea · CGMP (ISO 22716)

[coslabkorea@gmail.com](mailto:coslabkorea@gmail.com) · +82-32-715-4277 · [coslabkorea.com](https://coslabkorea.com/default/en/index.php)
