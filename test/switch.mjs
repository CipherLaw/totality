// Totality browser tests | © 2026 CipherLaw | https://www.cipher.law/ | MIT
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const file = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = file('totality.html');
let browser;
before(async () => { browser = await chromium.launch({ channel: process.env.CHANNEL }); });
after(async () => { await browser?.close(); });

async function open(t, options = {}) {
  const context = await browser.newContext({ colorScheme: 'light', ...options });
  t.after(() => context.close());
  await context.route('https://switch.test/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><script data-key="test" data-sync="tabs">' + file('totality.js') +
      '</script><style>' + file('totality.css') + '</style>' + html
  }));
  const page = await context.newPage();
  await page.goto('https://switch.test/');
  return page;
}
const button = page => page.getByRole('switch', { name: 'Dark mode' });
const waitTheme = (page, value) => page.waitForFunction(v => document.documentElement.dataset.theme === v, value);
const state = page => page.evaluate(() => window.totality.get());

test('demo uses the distributed markup', () => assert.ok(file('index.html').includes(html)));

test('follows the OS until keyboard override, persists on reload, resets to system', async t => {
  const page = await open(t, { reducedMotion: 'reduce' });
  assert.deepEqual(await state(page), { choice: 'system', theme: 'light' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await waitTheme(page, 'dark');
  await button(page).press('Space');
  assert.equal(await button(page).getAttribute('aria-checked'), 'false');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  assert.equal(await page.locator('.totality').evaluate(el => el.style.getPropertyValue('--totality-p')), '');
  await page.reload();
  assert.deepEqual(await state(page), { choice: 'light', theme: 'light' });
  await page.evaluate(() => totality.set('system'));
  await waitTheme(page, 'dark');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('test-theme')), null);
});

test('crosses totality and settles in both directions', async t => {
  const page = await open(t);
  for (const target of ['dark', 'light']) {
    await button(page).click();
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.totality-ring')).opacity) > .9);
    await waitTheme(page, target);
    await idle(page);
    assert.equal(await button(page).getAttribute('aria-checked'), String(target === 'dark'));
  }
});

test('rapid reversal cancels the previous destination', async t => {
  const page = await open(t);
  await button(page).click();
  await page.waitForSelector('.sky-shadow');
  await button(page).click();
  await idle(page);
  assert.deepEqual(await state(page), { choice: 'light', theme: 'light' });
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
});

test('tabs exchange the session choice, including a new tab', async t => {
  const page = await open(t, { reducedMotion: 'reduce' });
  await button(page).click();
  const second = await page.context().newPage();
  await second.goto(page.url());
  await waitTheme(second, 'dark');
  await button(second).press('Enter');
  await waitTheme(page, 'light');
});

test('touch still works with blocked storage and without view transitions', async t => {
  const page = await open(t, { hasTouch: true, viewport: { width: 320, height: 640 } });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw Error('disabled'); } });
    document.startViewTransition = undefined;
  });
  await page.reload();
  await button(page).tap();
  await waitTheme(page, 'dark');
  assert.deepEqual(await state(page), { choice: 'dark', theme: 'dark' });
});

async function idle(page) {
  await page.waitForFunction(() => !document.querySelector('.sky-shadow, [data-sky]')
    && !document.querySelector('.totality').style.getPropertyValue('--totality-p'));
}

async function startDrag(page) {
  const { x, y, width, height } = await button(page).boundingBox();
  const move = async fraction => {
    await page.mouse.move(x + width * fraction, y + height / 2);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  await move(.26);
  await page.mouse.down();
  return move;
}

test('drag crosses center continuously, lights the diamond and reverses without saving', async t => {
  const page = await open(t);
  const move = await startDrag(page);
  const positions = [];
  for (const fraction of [.45, .48, .5, .52, .55]) {
    await move(fraction);
    positions.push(await button(page).evaluate(el => Number(el.style.getPropertyValue('--totality-p'))));
    if (fraction === .5) {
      assert.equal(await page.locator('.sky-shadow').count(), 1);
      assert.equal(await page.locator('.totality-ring').evaluate(el => getComputedStyle(el, '::after').opacity), '0.78');
    }
  }
  assert.ok(positions.every((p, i) => !i || p > positions[i - 1]));
  await move(.5);
  await page.mouse.up();
  await idle(page);
  assert.deepEqual(await state(page), { choice: 'system', theme: 'light' });
});

test('Escape cancels the gesture, then a full drag sets the theme', async t => {
  const page = await open(t);
  const move = await startDrag(page);
  await move(.65);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await idle(page);
  assert.equal((await state(page)).choice, 'system');
  const again = await startDrag(page);
  await again(.72);
  await page.mouse.up();
  await idle(page);
  assert.deepEqual(await state(page), { choice: 'dark', theme: 'dark' });
});

test('forced colors skip the overlay and follow the device at startup', async t => {
  const page = await open(t, { colorScheme: 'dark', forcedColors: 'active' });
  assert.deepEqual(await state(page), { choice: 'system', theme: 'dark' });
  await button(page).press('Enter');
  assert.equal((await state(page)).theme, 'light');
  assert.equal(await page.locator('.sky-shadow').count(), 0);
});

test('default storage and markup use Totality', async t => {
  const page = await open(t, { reducedMotion: 'reduce' });
  await page.context().unrouteAll();
  await page.route('https://switch.test/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><script>' + file('totality.js') + '</script>' + html
  }));
  await page.reload();
  assert.equal(await button(page).getAttribute('class'), 'totality');
  await button(page).press('Space');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('totality-theme')), 'dark');
});

test('the palette follows the drag continuously and reverses without a color step', async t => {
  const page = await open(t);
  const move = await startDrag(page);
  await page.addStyleTag({ content: 'body { color: var(--totality-ink); background: var(--totality-paper) }' });
  const palette = () => page.evaluate(() => {
    // Compare rendered colors, not the subpixel precision of pointer coordinates.
    const ctx = document.createElement('canvas').getContext('2d');
    const rgb = color => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const body = getComputedStyle(document.body);
    const read = (el, pseudo) => getComputedStyle(document.querySelector(el), pseudo);
    return {
      blend: +Number(body.getPropertyValue('--totality-blend')).toFixed(4),
      ink: rgb(body.color),
      paper: rgb(body.backgroundColor),
      disc: rgb(read('.totality-disc', '::before').backgroundColor),
      lens: read('.totality-lens').boxShadow,
    };
  });
  const stops = [.15, .23, .24, .25, .26, .27, .36, .5, .8];
  const samples = [];
  for (const p of stops) {
    await move(.26 + .48 * p);
    samples.push(await palette());
  }
  for (let i = 2; i <= 5; i++) {
    const step = samples[i].blend - samples[i - 1].blend;
    assert.ok(step > 0 && step < .04);
    for (const key of ['ink', 'paper']) {
      const delta = Math.abs(samples[i][key][0] - samples[i - 1][key][0]);
      assert.ok(delta > 0 && delta < 10, key + ' should change gradually');
    }
  }
  assert.equal(samples.at(-1).blend, 1);
  await page.mouse.up();
  await idle(page);
  assert.equal(await page.evaluate(() => document.body.style.getPropertyValue('--totality-blend')), '');
  const { x, y, width, height } = await button(page).boundingBox();
  await page.mouse.move(x + width * .74, y + height / 2);
  await page.mouse.down();
  for (const [i, p] of [...stops.entries()].reverse()) {
    await move(.26 + .48 * p);
    assert.deepEqual(await palette(), samples[i]);
  }
  await page.mouse.up();
});

test('contours and outer glow peak at 50% and the sun grows toward night', async t => {
  const page = await open(t);
  const opacity = () => page.locator('.totality-contours').evaluate(el => Number(getComputedStyle(el).opacity));
  assert.equal(await opacity(), 0);
  const move = await startDrag(page);
  await move(.5);
  assert.equal(await opacity(), 0);
  assert.equal(await button(page).evaluate(el => Number(getComputedStyle(el, '::before').opacity)), .5);
  const sunWidth = () => page.locator('.totality-sun').evaluate(el => parseFloat(getComputedStyle(el).width));
  assert.equal(await sunWidth(), 15);
  await move(.62);
  const midway = await opacity();
  assert.ok(midway > 0 && midway < .5);
  await move(.74);
  assert.equal(await opacity(), .5);
  assert.equal(await sunWidth(), 20);
  await page.mouse.up();
  await idle(page);
  assert.equal(await opacity(), .5);
  assert.equal(await sunWidth(), 20);
  await page.emulateMedia({ forcedColors: 'active' });
  assert.equal(await page.locator('.totality-contours').isVisible(), false);
});
