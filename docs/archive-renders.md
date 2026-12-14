# Re-rendering the Archive pictures

The cards on the Archive page (`assets/archive/<templateId>.webp`) are made with the Studio's own
renderer (`CL.renderHQ`), all with one fixed camera, so the containers keep their true sizes next
to each other.

## Recipe

- 960 × 1200 px, 320 samples, WebP at quality 0.92
- `fill: 0.68`, `lift: 0.08`: the tallest container (107.9 mm) takes 68% of the frame height and
  every container stands on the same line, clear of the name bar on the card
- `size`: the container's height divided by the tallest container's height
- backdrop and studio: left to the renderer, which picks one of four sets from the product's own
  colours (`SETS` in `js/render/hq-render.js`): white for dark products, ivory for yellow and
  orange ones and for all-clear ones, soft yellow cream for pinks, reds and purples, and a deeper
  cream for products with white or very pale parts
- `blank-liptint` has no card and is skipped

## How

Open the site (the live one or a local copy served over http), open the browser console and paste
the snippet. Leave the tab in front while it runs; about 45 seconds a picture. Each finished
picture is downloaded as `<templateId>.webp`. Move the files into `assets/archive/`, then raise the
`?v=` number of the image address in `js/pages/gallery.js` and of `gallery.js` in `index.html`, and
commit.

```js
// ids to render; leave empty to render every card
const only = [];

const T = CL.templates;
const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
for (let i = 0; i < T.TEMPLATES.length; i++) {
  const tp = T.TEMPLATES[i];
  if (tp.templateId === 'blank-liptint' || (only.length && !only.includes(tp.templateId))) continue;
  const design = T.createDesign(tp.templateId, tp.model);
  const canvas = await CL.renderHQ(design, {
    width: 960, height: 1200, samples: 320, fill: 0.68, lift: 0.08,
    size: CL.models.getModel(design.model).h / tallest,
  });
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.92));
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${tp.templateId}.webp` });
  a.click();
  URL.revokeObjectURL(a.href);
  console.log('done', tp.templateId);
}
```

## Status

30 November 2026: all 36 cards follow this recipe, on the R11 container models.

4 December 2026: re-rendered the 17 cards with an opaque glossy or satin part (red-cap,
noir-cherry, porcelain-rose, plum-seoul, brick-type, number-one, lilac-milk, ivory-atelier,
strawberry-milk, rose-quartz, honey-glow, silver-mist, velvet-wine, plum-noir, peony-bloom,
ruby-glass, champagne-toast) after the soft-coat fix in hq-render.js: a mirror-smooth coat
showed the studio floor as a hard light block on solid caps. Any later change to FINISH means
re-rendering every card whose parts use that finish.

12 December 2026: Archive II, 50 new cards (milk-rose … velvet-noir in `js/data/templates.js`), drawn
after the lip tint looks pinned most on Pinterest at the time, made with the same recipe. Rendered
in Playwright's WebKit with a window (`headless: false`): headless WebKit traces far slower, and a
hidden tab is held back. About 8 minutes a picture there, against about 45 seconds in Safari.
All 50 rendered by 14 December 2026. The headed WebKit window closed by itself every few pictures, so
the script was run in a loop that starts it again; it skips pictures already written.

14 December 2026: Archive III, 50 cute logos (cute-jelly … cute-flutter in `js/data/templates.js`): a
bubbly word in one of the new Cute fonts plus, where it belongs to the word, ears, eyes, a snout or an
orbit ring, all in one ink, with a plain cap. None rendered yet: all 50 are listed in `UNRENDERED`.
Render each with the same recipe, put it in `assets/archive/<id>.webp`, and take its id out of that list.
