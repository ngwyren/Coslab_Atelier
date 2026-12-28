// What the browser checks share: the site under test, the browser, the screen sizes.
import { webkit, chromium, devices } from 'playwright';

export const BASE = process.env.BASE || 'http://localhost:8000';
/** Safari's engine, as `npx playwright install webkit` puts it on the computer; BROWSER=msedge or chrome: the one already there. */
export const launch = () => (process.env.BROWSER ? chromium.launch({ channel: process.env.BROWSER }) : webkit.launch());

export const SCREENS = {
  web: { viewport: { width: 1440, height: 900 } },
  iphone: devices['iPhone 15 Pro'],
  ipad: devices['iPad Pro 11'],
  se: devices['iPhone SE'],
};

/** A visitor of its own (nothing saved) on one of the screens. Other addresses (web fonts…) answer with nothing: no check waits on the Internet. */
export async function visitor(browser, screen, options = {}) {
  const context = await browser.newContext({ ...SCREENS[screen], ...options });
  await context.route((url) => /^https?:/.test(url) && !String(url).startsWith(BASE), (route) => route.fulfill({ contentType: 'text/css', body: '' }));
  return context;
}
