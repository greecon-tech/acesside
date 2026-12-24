#!/usr/bin/env node
// Renders the STANDARD social post for every initiative that has an aim in src/initiatives.json (the same data the
// website builds its pages from):
// three Ace's Side colour versions (light, night, primary) x two sizes (1080x1350, 1080x1080), plus a caption and
// alt text, all from one template. Every render is checked against the format's rules.
//
//   node tools/make-initiative-posts.mjs            all initiatives
// It also writes a web-sized copy of each mark to src/assets/marks/ for the website.
//   node tools/make-initiative-posts.mjs greecon    one initiative
//   FORMATS=portrait,square node tools/make-initiative-posts.mjs     also the 1080x1350 portrait
//
// Output: brand/social/initiatives/out/<slug>/ (posts, caption, alt text) and src/assets/marks/<mark> (website)
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { leaks } from './guard.mjs';
import { initiatives, lede, statusSentence } from '../src/initiatives.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/initiatives');
const only = process.argv[2];
// The square is the default: it is built for the Instagram profile grid. Portrait: FORMATS=portrait,square.
const FORMATS = (process.env.FORMATS || 'square').split(',').map((s) => s.trim());
if (FORMATS.some((f) => !['portrait', 'square'].includes(f))) throw new Error('FORMATS must be portrait, square or both');
const { chromium } = createRequire(import.meta.url)('playwright');

// ---- the standard words ------------------------------------------------------------------------------------------
const bodyText = (i) => [statusSentence(i), i.about].filter(Boolean).join(' ');
const caption = (i) => `${i.name} is an initiative with one aim: ${i.aim}.\n\n${bodyText(i)}\n\nMore at acesside.com/initiatives/${i.slug}\n\n${(i.hashtags || []).map((h) => '#' + h).join(' ')}\n`;
const alt = (i) => `Initiatives: ${i.name}. ${lede(i)} ${bodyText(i)} ${i.mark ? `Logos of Ace's Side and ${i.name}.` : "Logo of Ace's Side."}`;

const browser = await chromium.launch();
let failed = false;
for (const ini of initiatives.filter((i) => i.hasPage && (!only || i.slug === only))) {
  const out = join(dir, 'out', ini.slug);
  mkdirSync(out, { recursive: true });
  // Nothing confidential may reach a post (see tools/guard.mjs). The message never names the guarded terms.
  const words = [ini.name, ini.aim, ini.stage, ini.about, caption(ini), alt(ini)].join('\n');
  if (leaks(words)) { console.log(`FAIL ${ini.slug}: contains a term the founders keep confidential (tools/guard.mjs). Nothing rendered.`); failed = true; continue; }
  writeFileSync(join(out, 'caption.txt'), caption(ini));
  writeFileSync(join(out, 'alt-text.txt'), alt(ini) + '\n');
  if (ini.mark) {
    const tmp = mkdtempSync(join(tmpdir(), 'acesside-mark-'));
    const f = join(tmp, 'm.html');
    writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}img{display:block;height:200px;width:auto}</style><img id="m" src="${pathToFileURL(join(dir, 'marks', ini.mark)).href}">`);
    const mp = await browser.newPage({ deviceScaleFactor: 1, viewport: { width: 600, height: 400 } });
    await mp.goto(pathToFileURL(f).href);
    await mp.evaluate(() => document.getElementById('m').decode());
    mkdirSync(join(root, 'src/assets/marks'), { recursive: true });
    await (await mp.$('#m')).screenshot({ path: join(root, 'src/assets/marks', ini.mark), omitBackground: true });
    await mp.close(); rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`\n${ini.name}  (caption: first sentence ${caption(ini).split('\n')[0].length} characters)`);

  for (const f of FORMATS) {
    const [w, h] = f === 'portrait' ? [1080, 1350] : [1080, 1080];
    for (const v of ['light', 'night', 'primary']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await page.addInitScript((data) => { window.INITIATIVE = data; }, { name: ini.name, aim: ini.aim, status: statusSentence(ini), about: ini.about, mark: ini.mark ? `marks/${ini.mark}` : null, markScale: ini.markScale || 1 });
      await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}&f=${f}`);
      await page.evaluate(() => window.__ready);
      const r = await page.evaluate(({ v, f, expect }) => {
        const M = 96, problems = [], sizes = [];
        const SAFE_X = f === 'square' ? 175 : M;   // square: inside the middle 810px that the profile grid shows, with room to spare
        const s = document.querySelector('.slide'), sb = s.getBoundingClientRect();
        const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
        const all = [...s.querySelectorAll('*')].filter(shown);
        const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
        // margins (the logo images carry clear padding of their own)
        for (const el of all) {
          if (el.matches('.lockup, .lockup img')) continue;   // the Emblem file has its own clear space: the pixel check below covers the real ink
          const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
          const L = b.left - sb.left, R = sb.right - b.right, T = b.top - sb.top, B = sb.bottom - b.bottom;
          if (L < SAFE_X - 1 || R < SAFE_X - 1 || T < M - 1 || B < M - 1) problems.push(`<${el.tagName.toLowerCase()} class="${el.className}"> inside the margin (L${Math.round(L)} R${Math.round(R)} T${Math.round(T)} B${Math.round(B)})`);
          if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) sizes.push([parseFloat(getComputedStyle(el).fontSize), !!el.closest('.lockup')]);
        }
        // no overlaps
        const items = all.filter((el) => el.matches('h1, .label, .lede, .body p, .lockup span, .top .g'));
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const a = items[i].getBoundingClientRect(), b = items[j].getBoundingClientRect();
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) problems.push(`overlap: "${items[i].textContent.trim().slice(0, 14)}" / "${items[j].textContent.trim().slice(0, 14)}"`);
        }
        // the format: label, headline, mark
        if (document.querySelector('.label').textContent.trim() !== 'Initiatives') problems.push('the label must read "Initiatives"');
        if (document.querySelector('h1').textContent.trim() !== expect.name) problems.push('the headline must be the initiative name');
        const text = [...s.querySelectorAll('h1, .label, .lede, .body p')].map((e) => e.textContent).join(' ');
        if (/ace.{0,2}s\s*side/i.test(text)) problems.push('"Ace\u2019s Side" is repeated in the text; the logo already carries it');
        const g = [...s.querySelectorAll('.top .g')].find(shown);
        if (expect.mark && !g) problems.push('the initiative mark is missing');
        if (g) {
          const gh = g.getBoundingClientRect().height;
          if (gh > 100) problems.push(`the mark is ${Math.round(gh)}px tall: logos must stay small`);
          if (gh < 36) problems.push(`the mark is only ${Math.round(gh)}px tall: too small to read`);
          if (getComputedStyle(g).filter !== `url("#mono-${v}")`) problems.push('the mark is not drawn in the single ink colour');
        }
        // Brand Book typography
        for (const el of s.querySelectorAll('h1, .label, .lockup span')) {
          const cs = getComputedStyle(el), ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
          if (fam(el) !== 'Michroma') problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is ${fam(el)}, not Michroma`);
          if (cs.textTransform !== 'uppercase' && el.textContent.trim() !== el.textContent.trim().toUpperCase()) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is not in capitals`);
          if (!(ls >= 0.10 && ls <= 0.14)) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" letter-spacing is ${(ls * 100).toFixed(1)}% (brand: about 12%)`);
        }
        for (const el of s.querySelectorAll('.lede, .body p')) if (fam(el) !== 'Inter' || getComputedStyle(el).fontWeight !== '400') problems.push('message text must be Inter Regular');
        if (f === 'square') {   // small type, as asked
          const px = (sel) => parseFloat(getComputedStyle(s.querySelector(sel)).fontSize);
          if (px('h1') > 80) problems.push(`the name is ${px('h1')}px: the square keeps it small (80px at most)`);
          if (px('.lede') > 38 || px('.body p') > 34) problems.push('the square keeps the text small (lede 38px, body 34px at most)');
        }
        const faces = new Set(all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map(fam));
        if (faces.size > 2) problems.push(`more than two typefaces: ${[...faces].join(', ')}`);
        return { problems, small: sizes.filter(([fs, logo]) => fs < (logo ? 22 : 26)), smallest: Math.min(...sizes.filter((x) => !x[1]).map((x) => x[0])), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
      }, { v, f, expect: { name: ini.name, mark: !!ini.mark } });
      const shot = await (await page.$('.slide')).screenshot({ path: join(out, `${ini.slug}-${v}-${w}x${h}.png`) });
      // On the real picture: where is there any ink? In the square, all of it must survive the profile grid's centred 3:4 crop
      // (x 135 to 945 of 1080), with at least 15px to spare on each side.
      const ink = await page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
        let minX = 1e9, maxX = -1;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
        }
        return { minX, maxX };
      }, shot.toString('base64'));
      if (f === 'square' && (ink.minX < 150 || ink.maxX > 929)) r.problems.push(`ink reaches x ${ink.minX} to ${ink.maxX}: the profile grid shows only x 135 to 945 of a square`);
      const bad = r.problems.length || r.small.length || /unloaded|error/.test(r.fonts);
      console.log(`  ${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} smallest text ${r.smallest}px, ink x ${ink.minX} to ${ink.maxX}`);
      for (const p of r.problems) console.log('       -', p);
      if (r.small.length) console.log('       - text under 26px:', r.small.length);
      if (bad) failed = true;
      await page.close();
    }
  }
}
await browser.close();
if (failed) process.exit(1);
