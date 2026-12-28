# Browser checks

They drive the real site in WebKit (the engine of Safari and of every browser on iPhone) at
desktop, iPhone and iPad sizes, and print `FAILS []` / `ERRS []` when all is well. (`server.mjs` needs none of
this: `node tests/server.mjs` checks the Archive server by itself.)

```bash
python3 -m http.server 8000        # in the repo folder, in its own terminal
cd tests
npm install                        # once
npx playwright install webkit      # once
```

| Command | Checks |
| :--- | :--- |
| `node studio.mjs` | Every Studio control is pressed and its result checked (colour, text, logo, 3D, save, export, leave) on 4 screen sizes |
| `node save.mjs` | The Save dialog, with and without "Send to Archive" |
| `node studio-parts.mjs` | First-visit tour, leave dialog (Stay / Don't save), number boxes |
| `node look.mjs before` … change … `node look.mjs after`, then `node look.mjs --diff before after` | Nothing on screen moved: compares the style and box of every element on 90 screens |

`browser.mjs` holds what they share. One screen only: `node studio.mjs iphone`. Other address: `BASE=http://localhost:5500 node studio.mjs`.
Without WebKit: `BROWSER=msedge` (or `chrome`) uses the browser already on the computer. Screenshots and reports go to `tests/out/`.
Requests to other sites (web fonts) are blocked, so the checks never wait on the Internet.
