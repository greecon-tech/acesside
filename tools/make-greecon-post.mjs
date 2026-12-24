#!/usr/bin/env node
// Renders brand/social/greecon-intro/v3/post.html as one post in three Ace's Side colour versions
// (light, night, primary) and two sizes (1080 x 1350, 1080 x 1080), and checks every render:
// 96px margins, no overlaps, nothing under 26px, fonts loaded, and the Greecon G staying small.
//   node tools/make-greecon-post.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/greecon-intro/v3');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
let failed = false;
for (const f of ['portrait', 'square']) {
  const [w, h] = f === 'portrait' ? [1080, 1350] : [1080, 1080];
  for (const v of ['light', 'night', 'primary']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(dir, process.env.POSTFILE || 'post.html')).href + `?v=${v}&f=${f}`);
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      const M = 96, problems = [], sizes = [];
      const s = document.querySelector('.slide'), sb = s.getBoundingClientRect();
      const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
      const all = [...s.querySelectorAll('*')].filter(shown);
      for (const el of all) {
        if (el.hasAttribute('data-bleed') || el.matches('.lockup img')) continue;   // the big G bleeds; the logo image has clear padding
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const L = b.left - sb.left, R = sb.right - b.right, T = b.top - sb.top, B = sb.bottom - b.bottom;
        if (L < M - 1 || R < M - 1 || T < M - 1 || B < M - 1) problems.push(`<${el.tagName.toLowerCase()} class="${el.className}"> inside the margin (L${Math.round(L)} R${Math.round(R)} T${Math.round(T)} B${Math.round(B)})`);
        if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) sizes.push([parseFloat(getComputedStyle(el).fontSize), !!el.closest('.lockup'), el.textContent.trim().slice(0, 20)]);
      }
      const items = all.filter((el) => el.matches('h1, p, .url, .lockup span, .g') && !el.hasAttribute('data-bleed') || el.matches('.g'));
      const texts = all.filter((el) => el.matches('h1, p, .url, .lockup span, .top .g'));
      for (let i = 0; i < texts.length; i++) {
        for (let j = i + 1; j < texts.length; j++) {
          if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
          const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) problems.push(`text overlaps text: "${texts[i].textContent.trim().slice(0, 16)}" / "${texts[j].textContent.trim().slice(0, 16)}"`);
        }
        for (const g of all.filter((e) => e.hasAttribute('data-bleed'))) {
          const a = texts[i].getBoundingClientRect(), b = g.getBoundingClientRect();
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) problems.push(`the G runs into "${texts[i].textContent.trim().slice(0, 16)}"`);
        }
      }
      // The Ace's Side logo already carries the name: it must not be repeated in the post's own text.
      const textOnly = [...s.querySelectorAll('h1, .label, .lede, .body p')].map((e) => e.textContent).join(' ');
      if (/ace.{0,2}s\s*side/i.test(textOnly)) problems.push('the name "Ace\u2019s Side" is repeated in the text; the logo already carries it');
      if (!/greecon/i.test(s.querySelector('h1').textContent)) problems.push('the headline must be about Greecon');
      // Brand Book typography: display = Michroma, capitals, about +12% letter-spacing; message = Inter regular; two typefaces only.
      const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const ratio = (el) => parseFloat(getComputedStyle(el).letterSpacing) / parseFloat(getComputedStyle(el).fontSize);
      for (const el of s.querySelectorAll('h1, .label, .lockup span')) {
        const cs = getComputedStyle(el);
        if (fam(el) !== 'Michroma') problems.push(`display text "${el.textContent.trim().slice(0, 18)}" is set in ${fam(el)}, not Michroma`);
        if (cs.textTransform !== 'uppercase' && el.textContent.trim() !== el.textContent.trim().toUpperCase()) problems.push(`display text "${el.textContent.trim().slice(0, 18)}" is not in capitals`);
        const r = ratio(el); if (!(r >= 0.10 && r <= 0.14)) problems.push(`display text "${el.textContent.trim().slice(0, 18)}" letter-spacing is ${(r * 100).toFixed(1)}% (brand: about 12%)`);
      }
      for (const el of s.querySelectorAll('.body p, .lede')) {
        if (fam(el) !== 'Inter' || getComputedStyle(el).fontWeight !== '400') problems.push(`message text is ${fam(el)} ${getComputedStyle(el).fontWeight}, not Inter Regular`);
      }
      const faces = new Set([...s.querySelectorAll('*')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map(fam));
      if (faces.size > 2) problems.push(`more than two typefaces: ${[...faces].join(', ')}`);
      const g = [...document.querySelectorAll('.top .g')].find((e) => e.getClientRects().length);
      if (g && g.getBoundingClientRect().height > 100) problems.push(`the Greecon G is ${Math.round(g.getBoundingClientRect().height)}px tall: logos must stay small`);
      return { problems, small: sizes.filter(([fs, logo]) => fs < (logo ? 22 : 26)), smallest: Math.min(...sizes.filter((x) => !x[1]).map((x) => x[0])), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
    });
    const out = join(dir, `greecon-post-${v}-${w}x${h}.png`);
    await (await page.$('.slide')).screenshot({ path: out });
    const bad = r.problems.length || r.small.length || /unloaded|error/.test(r.fonts);
    console.log(`${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} smallest text ${r.smallest}px | ${r.fonts}`);
    for (const p of r.problems) console.log('     -', p);
    for (const p of r.small) console.log('     - too small:', p);
    if (bad) failed = true;
    await page.close();
  }
}
await browser.close();
if (failed) process.exit(1);
