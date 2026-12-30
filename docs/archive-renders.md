# Re-rendering the Archive pictures

The cards on the Archive page (`assets/archive/<templateId>.webp`) are made with the Studio's own
renderer (`CL.renderHQ`), all with one fixed camera, so the containers keep their true sizes next
to each other.

## Recipe

- 960 × 1200 px, 320 samples, WebP at quality 0.92
- `fill: 0.585`, `lift: 0.0765`: the tallest container (107.9 mm) takes 58.5% of the frame height, as far
  from the top as from the name bar on the card, and every container stands on the same line. The
  pictures made before 23-12-2026 (0.68, 0.08) were brought to this frame by drawing them at 86%
- `size`: the container's height divided by the tallest container's height
- another framing, camera or container: `seen` in `js/data/containers.js`, each container's outline in these pictures, is
  to be traced again (the 3D view through `aimShot`, the container itself made smaller, not the picture of it)
- backdrop and studio: left to the renderer, which picks one of four sets from the product's own
  colours (`SETS` in `js/render/hq-render.js`): white for dark products, ivory for yellow and
  orange ones and for all-clear ones, soft yellow cream for pinks, reds and purples, and a deeper
  cream for products with white or very pale parts
- `blank-liptint` has no card and is skipped

## How

Open the site (the live one or a local copy served over http), open the browser console and paste
the snippet. Leave the tab in front while it runs; about 45 seconds a picture. Each finished
picture is downloaded as `<templateId>.webp`. Move the files into `assets/archive/`, then raise the
`?v=` number of the image address in `js/data/templates.js` and of `templates.js` in `index.html`, and
commit.

```js
// ids to render; leave empty to render every card
const only = [];

await CL.loadStudio(); // the renderer is one of the Studio's scripts, loaded on demand
const T = CL.templates;
const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
for (let i = 0; i < T.TEMPLATES.length; i++) {
  const tp = T.TEMPLATES[i];
  if (tp.templateId === 'blank-liptint' || (only.length && !only.includes(tp.templateId))) continue;
  const design = T.createDesign(tp.templateId, tp.model);
  const canvas = await CL.renderHQ(design, {
    width: 960, height: 1200, samples: 320, fill: 0.585, lift: 0.0765,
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
orbit ring, all in one ink, with a plain cap. All 50 rendered the same day with the same recipe, in
headless Edge on a desktop RTX 3070 (`--headless=new --use-angle=d3d11 --ignore-gpu-blocklist`), about
30 seconds a picture, and taken out of `UNRENDERED`. A new card stays in that list until its picture is
in `assets/archive/`. The first test cut its word at both sides: the lettering was sized while its font
was still loading, so it was measured in the narrower fallback face and drawn in the real one.
`CL.exporter.fontCSS` now waits for each text layer's face first (exporter.js v=24).

Still the same day, a few letters were cut at the edge of the safe zone, which clips the artwork in 2D,
3D and HQ alike:
- A heavy or script face swings past its own letter width (the y of Shrikhand, Dancing Script's tails),
  and the fit that fills the safe zone measured only the letter widths. `textLayout` in lipstick-svg.js
  (v=62) now makes room for that overhang. strawberry-milk, strawberry-syrup, velvet-wine,
  champagne-toast and cinnamon-roll came out a little smaller and were rendered again.
- A word filling the whole width of a wide container put its last letter where the round body turns
  away from the camera. The 18 cute logos on cl-sc01, cl-sc02, cl-ss01 and cl-ss02 now have their own
  size, about 85% of the safe width measured on their ink. cute-bunny's ears and cute-piggy's snout
  moved down inside the safe zone.
- Four vertical words ran past the bottom of the safe zone: wine-glass read "VINE GLASS", and
  midnight-berry, cotton-candy and melon-water lost a sliver. They moved up (`y`).

All of these were rendered again; the image address went to `?v=32`. To check that no lettering or
drawing in any template reaches past its safe zone, measure each text layer with `CL.render.textInk`
and each drawing's ink, then compare both with `CL.models.layout(model)[part].safe`.

Later on 14 December, four more were rendered again and the image address went to `?v=33`:
- jelly-heart and bow-pink: their "♡" (a thin outline from a fallback face) is gone, at the owner's
  request; jelly-heart is the word alone (image address `?v=34`).
- cute-bear and cute-kitty: their ears stood about one font size above the word, twice the gap of
  cute-panda. `topY` brings them down to the same gap as the panda (about 0.57 of the font size).
- cute-panda: the right half of its white body showed grain, so it was rendered with 640 samples.

16 December 2026: cute-bunny and cute-piggy were removed and 16 cute designs were rendered again (image address `?v=35`):
- 13 had the same cap and body colours as another design (four were white over yellow, four white over
  pale pink, …) and got colours of their own. Before adding a design, compare its cap and body with the others.
- cute-bubbly, cute-twinkle and cute-starry lost the ring around the word: its line ran through the letters.
- cute-kitty, cute-mochi, cute-bear, cute-panda (640 samples) and cute-froggy then lost their ears and eyes
  (image address `?v=36`). Every cute logo is now the word alone; keep it so.

28 December 2026: 18 codes of the Pantone list had a wrong screen colour (1945 C stood at 187 C's red, 7416 C was too
pink, 5125 C too grey, …). They now have their published value, and every sample names the code it really shows.
- Where a real code looks the same as the old picture (CIEDE2000 under 2) the sample took that code and kept its picture:
  187 C, 495 C, 7420 C, 7608 C, 729 C.
- Eleven changed to the eye and were rendered again: coral-reef, graphite-red, lilac-milk, mauve-line, peach-fizz,
  petal-water, plum-noir, plum-seoul, red-cap, rose-quartz, sugar-glaze.

To render on any Windows PC with a GPU: `tools/render/README.md` (`.\tools\render\render.ps1`, then `-install`).
