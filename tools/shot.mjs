// phone-landscape screenshots of the built game: node tools/shot.mjs 0 8000 30000
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { mkdir } from 'node:fs/promises';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { console.error('playwright not installed'); process.exit(1); }
await mkdir('.superpowers/shots', { recursive: true });
const server = await preview({ preview: { port: 4188 } });
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const x of process.argv.slice(2).length ? process.argv.slice(2) : ['0']) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 800)); });
  await page.goto(`http://localhost:4188/?x=${x}`);
  await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
  await page.tap('#overlay');
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const c = __game.combat; c.time = 20; const p = c.player; c.bandits.forEach((b, i) => Object.assign(b.jet.pos, { x: p.pos.x + 220 + i * 90, y: p.pos.y + 15 * i, z: p.pos.z + (i - 1) * 40 })); });
  await page.keyboard.press('a');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `.superpowers/shots/${x}.png` });
  console.log(x, await page.evaluate(() => ({ x: Math.round(__game.jet.pos.x), y: Math.round(__game.jet.pos.y), alive: __game.jet.alive, scale: __game.governor.scale })));
  await page.close();
}
await browser.close(); server.httpServer.close(); process.exit(0);
