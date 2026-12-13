// Capture the actual switch halfway through a drag for the README.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch({ channel: process.env.CHANNEL });
try {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 680 },
    colorScheme: 'light',
    reducedMotion: 'no-preference',
  });
  await page.goto(new URL('../index.html', import.meta.url).href);
  await page.evaluate(() => document.fonts.ready);
  const button = page.getByRole('switch');
  const { x, y, width, height } = await button.boundingBox();
  await page.mouse.move(x + .26 * width, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 8 });
  await page.waitForFunction(() => document.body.style.getPropertyValue('--totality') === '1');
  await page.screenshot({
    path: fileURLToPath(new URL('../preview.png', import.meta.url)),
    style: 'header, footer { visibility: hidden; }',
  });
} finally {
  await browser.close();
}
