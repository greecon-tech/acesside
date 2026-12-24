#!/usr/bin/env node
// Renders the STANDARD social post for every initiative that has an aim in src/initiatives.json (the same data the
// website builds its pages from):
// three Ace's Side colour versions (light, night, primary) x two sizes (1080x1350, 1080x1080), plus a caption and
// alt text, all from one template. Every render is checked against the format's rules.
//
//   node tools/make-initiative-posts.mjs            all initiatives
// It also writes a web-sized copy of each mark to src/assets/marks/ for the website.
//   node tools/make-initiative-posts.mjs greecon    one initiative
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

  for (const f of ['portrait', 'square']) {
    const [w, h] = f === 'portrait' ? [1080, 1350] : [1080, 1080];
    for (const v of ['light', 'night', 'primary']) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await page.addInitScript((data) => { window.INITIATIVE = data; }, { name: ini.name, aim: ini.aim, status: statusSentence(ini), about: ini.about, mark: ini.mark ? `marks/${ini.mark}` : null, markScale: ini.markScale || 1 });
      await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}&f=${f}`);
      await page.evaluate(() => window.__ready);
      const r = await page.evaluate(({ v, expect }) => {
        const M = 96, problems = [], sizes = [];
        const s = document.querySelector('.slide'), sb = s.getBoundingClientRect();
        const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
        const all = [...s.querySelectorAll('*')].filter(shown);
        const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
        // margins (the logo images carry clear padding of their own)
        for (const el of all) {
          if (el.matches('.lockup img')) continue;
          const b = el.getBoundingClientRect(); if (!b.width || !b.height) continue;
          const L = b.left - sb.left, R = sb.right - b.right, T = b.top - sb.top, B = sb.bottom - b.bottom;
          if (L < M - 1 || R < M - 1 || T < M - 1 || B < M - 1) problems.push(`<${el.tagName.toLowerCase()} class="${el.className}"> inside the margin (L${Math.round(L)} R${Math.round(R)} T${Math.round(T)} B${Math.round(B)})`);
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
        const faces = new Set(all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map(fam));
        if (faces.size > 2) problems.push(`more than two typefaces: ${[...faces].join(', ')}`);
        return { problems, small: sizes.filter(([fs, logo]) => fs < (logo ? 22 : 26)), smallest: Math.min(...sizes.filter((x) => !x[1]).map((x) => x[0])), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
      }, { v, expect: { name: ini.name, mark: !!ini.mark } });
      await (await page.$('.slide')).screenshot({ path: join(out, `${ini.slug}-${v}-${w}x${h}.png`) });
      const bad = r.problems.length || r.small.length || /unloaded|error/.test(r.fonts);
      console.log(`  ${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} smallest text ${r.smallest}px`);
      for (const p of r.problems) console.log('       -', p);
      if (r.small.length) console.log('       - text under 26px:', r.small.length);
      if (bad) failed = true;
      await page.close();
    }
  }
}
await browser.close();
if (failed) process.exit(1);
