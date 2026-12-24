#!/usr/bin/env node
// Renders brand/social/greecon-intro/v2/carousel.html into five 1080 x 1350 PNG slides and one PDF (for LinkedIn's
// document posts), and runs the checks a careful art director would: margins, minimum text size, fonts loaded.
//   node tools/make-carousel.mjs
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/greecon-intro/v2');
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(dir, 'carousel.html')).href);
await page.evaluate(() => document.fonts.ready);

const report = await page.evaluate(() => {
  const M = 96, problems = [], mins = [];
  const slides = [...document.querySelectorAll('.slide')];
  for (const s of slides) {
    const sb = s.getBoundingClientRect();
    for (const el of s.querySelectorAll('*')) {
      if (el.hasAttribute('data-bleed') || el.closest('[data-bleed]')) continue;       // the big G is meant to bleed
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const left = r.left - sb.left, right = sb.right - r.right, top = r.top - sb.top, bottom = sb.bottom - r.bottom;
      if (left < M - 1 || right < M - 1 || top < M - 1 || bottom < M - 1) problems.push(`slide ${s.dataset.n}: <${el.tagName.toLowerCase()} class="${el.className}"> is inside the ${M}px margin (L${Math.round(left)} R${Math.round(right)} T${Math.round(top)} B${Math.round(bottom)})`);
      if (hasText) { const fs = parseFloat(getComputedStyle(el).fontSize); const logo = !!el.closest('.lockup'); mins.push([fs, logo, s.dataset.n, el.textContent.trim().slice(0, 24)]); }
    }
    // nothing may overlap anything else (text on text, text on the signature, ...), except the intentional bleed
    const items = [...s.querySelectorAll('img, h1, h2, p, li, .count, .lockup')].filter((el) => !el.hasAttribute('data-bleed') && !el.closest('[data-bleed]'));
    const leaf = items.filter((a) => !items.some((b) => b !== a && a.contains(b)));
    for (let i = 0; i < leaf.length; i++) for (let j = i + 1; j < leaf.length; j++) {
      const a = leaf[i].getBoundingClientRect(), b = leaf[j].getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2) problems.push(`slide ${s.dataset.n}: "${leaf[i].textContent.trim().slice(0, 18) || leaf[i].className}" overlaps "${leaf[j].textContent.trim().slice(0, 18) || leaf[j].className}"`);
    }
    // the big G on the cover must not run into the text beside it
    const g = s.querySelector('[data-bleed]');
    if (g) for (const t of s.querySelectorAll('p, h1')) { const a = g.getBoundingClientRect(), b = t.getBoundingClientRect(); const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 2 && h > 2) problems.push(`slide ${s.dataset.n}: the big G runs into "${t.textContent.trim().slice(0, 18)}"`); }
  }
  const small = mins.filter(([fs, logo]) => fs < (logo ? 22 : 26));
  return { problems, small, count: slides.length, fonts: [...document.fonts].map((f) => `${f.family}:${f.status}`), smallest: Math.min(...mins.filter((m) => !m[1]).map((m) => m[0])) };
});
console.log('fonts:', report.fonts.join(', '), '| slides:', report.count, '| smallest text (excluding the logo):', report.smallest + 'px');
if (report.small.length) console.log('TOO SMALL:', report.small);
if (report.problems.length) console.log('PROBLEMS:\n  ' + report.problems.join('\n  '));
else console.log('layout checks: margins and heights OK');

const slides = await page.$$('.slide');
for (let i = 0; i < slides.length; i++) {
  await slides[i].screenshot({ path: join(dir, `greecon-slide-0${i + 1}.png`) });
}
await page.pdf({ path: join(dir, 'greecon-carousel.pdf'), width: '1080px', height: '1350px', printBackground: true, preferCSSPageSize: true });
console.log('wrote 5 slides + greecon-carousel.pdf');
await browser.close();
if (report.problems.length || report.small.length) process.exit(1);
