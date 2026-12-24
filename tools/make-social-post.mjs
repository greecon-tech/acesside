#!/usr/bin/env node
// Renders brand/social/greecon-intro/post.html to PNG: 1080 x 1350 (the size to upload) and 2160 x 2700 (sharper, for
// platforms that accept it), and checks that nothing overflows the canvas.
//   node tools/make-social-post.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/greecon-intro');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const [scale, file] of [[1, 'greecon-intro-1080x1350.png'], [2, 'greecon-intro-2160x2700.png']]) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: scale });
  await page.goto(pathToFileURL(join(dir, 'post.html')).href);
  await page.evaluate(() => document.fonts.ready);
  const fit = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('.post *')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > 1080 - 80 + 0.5 || r.left < 80 - 0.5 && el.closest('.post') !== el) || r.bottom > 1350 - 60 + 0.5) out.push(`${el.tagName}.${el.className} ${Math.round(r.left)}-${Math.round(r.right)} x ${Math.round(r.top)}-${Math.round(r.bottom)}`);
    }
    const post = document.querySelector('.post');
    return { out, sh: post.scrollHeight, ch: post.clientHeight, fonts: [...document.fonts].map((f) => `${f.family}:${f.status}`) };
  });
  if (scale === 1) console.log('fonts:', fit.fonts.join(', '), '| content height', fit.sh, 'of', fit.ch, fit.sh > fit.ch ? '  <-- OVERFLOWS' : '(fits)');
  if (fit.out.length) console.log('outside the safe margin:', fit.out.slice(0, 6));
  await page.screenshot({ path: join(dir, file) });
  console.log('wrote', file);
  await page.close();
}
await browser.close();
