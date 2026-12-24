#!/usr/bin/env node
// Renders the STANDARD social post for every initiative that has an aim in src/initiatives.json (the same data the
// website builds its pages from):
// three Ace's Side colour versions (light, night, primary), plus a caption and alt text, all from one template.
// The default is the SQUARE (1080x1080), a framed poster card built for the Instagram profile grid; the 1080x1350 portrait
// is optional (FORMATS=portrait,square). Every render is checked against the format's rules.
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
const alt = (i) => `Initiatives: ${i.name}. One aim: ${i.aim}. ${i.stage}. ${i.mark ? `Logos of Ace's Side and ${i.name}.` : "Logo of Ace's Side."}`;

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
      await page.addInitScript((data) => { window.INITIATIVE = data; }, { name: ini.name, aim: ini.aim, status: statusSentence(ini), stage: ini.stage, about: ini.about, mark: ini.mark ? `marks/${ini.mark}` : null, markScale: ini.markScale || 1 });
      await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}&f=${f}`);
      await page.evaluate(() => window.__ready);
      const checkLegacy = ({ v, expect }) => {
        const M = 96, problems = [], sizes = [];
        const s = document.querySelector('.slide'), sb = s.getBoundingClientRect();
        const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
        const all = [...s.querySelectorAll('.legacy *')].filter(shown);
        const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
        // margins (the logo images carry clear padding of their own)
        for (const el of all) {
          if (el.matches('.lockup, .lockup img')) continue;   // the Emblem file has its own clear space: the pixel check below covers the real ink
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
        if (document.querySelector('.legacy .label').textContent.trim() !== 'Initiatives') problems.push('the label must read "Initiatives"');
        if (document.querySelector('.legacy h1').textContent.trim() !== expect.name) problems.push('the headline must be the initiative name');
        const text = [...s.querySelectorAll('.legacy h1, .legacy .label, .legacy .lede, .legacy .body p')].map((e) => e.textContent).join(' ');
        if (/ace.{0,2}s\s*side/i.test(text)) problems.push('"Ace\u2019s Side" is repeated in the text; the logo already carries it');
        const g = [...s.querySelectorAll('.legacy .top .g')].find(shown);
        if (expect.mark && !g) problems.push('the initiative mark is missing');
        if (g) {
          const gh = g.getBoundingClientRect().height;
          if (gh > 100) problems.push(`the mark is ${Math.round(gh)}px tall: logos must stay small`);
          if (gh < 36) problems.push(`the mark is only ${Math.round(gh)}px tall: too small to read`);
          if (getComputedStyle(g).filter !== `url("#mono-${v}")`) problems.push('the mark is not drawn in the single ink colour');
        }
        // Brand Book typography
        for (const el of s.querySelectorAll('.legacy h1, .legacy .label, .legacy .lockup span')) {
          const cs = getComputedStyle(el), ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
          if (fam(el) !== 'Michroma') problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is ${fam(el)}, not Michroma`);
          if (cs.textTransform !== 'uppercase' && el.textContent.trim() !== el.textContent.trim().toUpperCase()) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is not in capitals`);
          if (!(ls >= 0.10 && ls <= 0.14)) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" letter-spacing is ${(ls * 100).toFixed(1)}% (brand: about 12%)`);
        }
        for (const el of s.querySelectorAll('.legacy .lede, .legacy .body p')) if (fam(el) !== 'Inter' || getComputedStyle(el).fontWeight !== '400') problems.push('message text must be Inter Regular');
        const faces = new Set(all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map(fam));
        if (faces.size > 2) problems.push(`more than two typefaces: ${[...faces].join(', ')}`);
        return { problems, small: sizes.filter(([fs, logo]) => fs < (logo ? 22 : 26)), smallest: Math.min(...sizes.filter((x) => !x[1]).map((x) => x[0])), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
      };
      // The square: the framed poster card (the founders' design "B").
      const checkCard = ({ v, expect }) => {
        const problems = [], sizes = [];
        const s = document.querySelector('.slide'), sb = s.getBoundingClientRect(), cx = sb.left + sb.width / 2;
        const C = s.querySelector('.card'), q = (sel) => C.querySelector(sel);
        const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
        const box = (el) => el.getBoundingClientRect();
        // The real extent of text (not its container) and of the logo (not the Emblem file's clear space):
        // trailing letter-spacing is not ink, and the Emblem file has 23.8% clear space left and right.
        const textBox = (el) => {
          const r = document.createRange(); r.selectNodeContents(el);
          const b = r.getBoundingClientRect(), ls = parseFloat(getComputedStyle(el).letterSpacing) || 0;
          return { left: b.left, right: b.right - ls, top: b.top, bottom: b.bottom };
        };
        const logoBox = () => {
          const img = [...lockup.querySelectorAll('img')].find((i) => i.getClientRects().length), ib = box(img), sp = textBox(lockup.querySelector('span'));
          return { left: ib.left + ib.width * (244 / 1024), right: sp.right, top: Math.min(ib.top + ib.height * (181 / 1024), sp.top), bottom: Math.max(ib.bottom - ib.height * (187 / 1024), sp.bottom) };
        };
        const label = q('.label'), name = q('.name'), aim = q('.aim'), stage = q('.stage'), lockup = q('.lockup'), mark = q('.g');
        const frame = box(q('.frame'));
        // the frame is exactly the profile grid's 3:4 tile, centred
        if (Math.abs(frame.width / frame.height - 0.75) > 0.005) problems.push(`the frame is ${Math.round(frame.width)} x ${Math.round(frame.height)}, not 3:4`);
        if (Math.abs((frame.left + frame.right) / 2 - cx) > 1) problems.push('the frame is not centred');
        // words
        if (label.textContent.trim() !== 'Initiatives') problems.push('the label must read "Initiatives"');
        if (name.textContent.trim() !== expect.name) problems.push('the name must be the initiative name');
        if (aim.textContent.trim() !== expect.aimLine) problems.push(`the aim line must read "${expect.aimLine}"`);
        if (stage.textContent.trim() !== expect.stage) problems.push(`the stage must read "${expect.stage}"`);
        const text = [label, name, aim, stage].map((e) => e.textContent).join(' ');
        if (/ace.{0,2}s\s*side/i.test(text)) problems.push('"Ace\u2019s Side" is repeated in the text; the logo already carries it');
        // the mark: the focal point, one ink colour
        if (expect.mark && !mark) problems.push('the initiative mark is missing');
        if (mark) {
          const mh = box(mark).height, want = 156 * expect.markScale;
          if (Math.abs(mh - want) > 1) problems.push(`the mark is ${Math.round(mh)}px tall, expected ${Math.round(want)}`);
          if (getComputedStyle(mark).filter !== `url("#mono-${v}")`) problems.push('the mark is not drawn in the single ink colour');
        }
        // everything centred
        const parts = [['label', textBox(label)], ['name', textBox(name)], ['aim', textBox(aim)], ['stage', box(stage)], ['logo', logoBox()], ...(mark ? [['mark', box(mark)]] : [])];
        for (const [n, b] of parts) {
          if (Math.abs((b.left + b.right) / 2 - cx) > 2) problems.push(`the ${n} is not centred (off by ${Math.round((b.left + b.right) / 2 - cx)}px)`);
        }
        // inside the frame with room, in order, not touching
        const inner = { l: frame.left + 40, r: frame.right - 40, t: frame.top + 40, b: frame.bottom - 40 };
        for (const [n, b] of parts) {
          if (b.left < inner.l || b.right > inner.r || b.top < inner.t || b.bottom > inner.b) problems.push(`the ${n} is closer than 40px to the frame`);
        }
        const first = box(mark || name), last = box(stage), lb = logoBox();
        if (textBox(label).bottom + 24 > first.top) problems.push('the label is too close to the content');
        if (last.bottom + 24 > lb.top) problems.push('the content is too close to the logo');
        // Brand Book typography
        for (const el of [label, name, lockup.querySelector('span')]) {
          const cs = getComputedStyle(el), ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
          if (fam(el) !== 'Michroma') problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is ${fam(el)}, not Michroma`);
          if (cs.textTransform !== 'uppercase' && el.textContent.trim() !== el.textContent.trim().toUpperCase()) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is not in capitals`);
          if (!(ls >= 0.10 && ls <= 0.14)) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" letter-spacing is ${(ls * 100).toFixed(1)}% (brand: about 12%)`);
        }
        for (const el of [aim, stage]) if (fam(el) !== 'Inter' || getComputedStyle(el).fontWeight !== '400') problems.push('message text must be Inter Regular');
        // small type, as asked
        const px = (el) => parseFloat(getComputedStyle(el).fontSize);
        if (px(name) > 60) problems.push(`the name is ${px(name)}px: the square keeps it small (60px at most)`);
        if (px(aim) > 34) problems.push(`the aim line is ${px(aim)}px: the square keeps it small (34px at most)`);
        for (const [el, logo] of [[label, 0], [name, 0], [aim, 0], [stage.querySelector('span'), 0], [lockup.querySelector('span'), 1]]) sizes.push([px(el), !!logo]);
        const faces = new Set([label, name, aim, stage, lockup.querySelector('span')].map(fam));
        if (faces.size > 2) problems.push(`more than two typefaces: ${[...faces].join(', ')}`);
        return { problems, small: sizes.filter(([fs, logo]) => fs < (logo ? 22 : 26)), smallest: Math.min(...sizes.filter((x) => !x[1]).map((x) => x[0])), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
      };
      const r = f === 'square'
        ? await page.evaluate(checkCard, { v, expect: { name: ini.name, mark: !!ini.mark, markScale: ini.markScale || 1, aimLine: `One aim: ${ini.aim}.`, stage: ini.stage } })
        : await page.evaluate(checkLegacy, { v, expect: { name: ini.name, mark: !!ini.mark } });
      const shot = await (await page.$('.slide')).screenshot({ path: join(out, `${ini.slug}-${v}-${w}x${h}.png`) });
      // On the real picture: where is there any ink? In the square, all of it must survive the profile grid's centred 3:4 crop
      // (x 135 to 945 of 1080), with at least 15px to spare on each side.
      const ink = await page.evaluate(async (b64) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
        const isInk = (x, y) => { const i = (y * c.width + x) * 4; return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40; };
        let minX = 1e9, maxX = -1;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (isInk(x, y)) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
        // Bands of content INSIDE the frame (x 175 to 905, clear of the frame's own lines): runs of rows that hold ink, split by
        // gaps of 12px or more. Each band's ink must be centred on the picture (x 540), within 3px.
        const bands = []; let cur = null, gap = 0;
        for (let y = 40; y < c.height - 40; y++) {
          let lo = 1e9, hi = -1;
          for (let x = 175; x <= 905; x++) if (isInk(x, y)) { if (x < lo) lo = x; if (x > hi) hi = x; }
          if (hi >= 0) { gap = 0; if (!cur) { cur = { y0: y, lo, hi }; bands.push(cur); } cur.lo = Math.min(cur.lo, lo); cur.hi = Math.max(cur.hi, hi); cur.y1 = y; }
          else if (cur && ++gap >= 12) cur = null;
        }
        return { minX, maxX, bands: bands.map((b) => ({ y: b.y0, off: (b.lo + b.hi + 1) / 2 - c.width / 2 })) };
      }, shot.toString('base64'));
      if (f === 'square') for (const b of ink.bands) if (Math.abs(b.off) > 3) r.problems.push(`content at y ${b.y} is ${b.off > 0 ? '+' : ''}${b.off.toFixed(1)}px off the centre line`);
      if (f === 'square' && (ink.minX < 150 || ink.maxX > 929)) r.problems.push(`ink reaches x ${ink.minX} to ${ink.maxX}: the profile grid shows only x 135 to 945 of a square`);
      const bad = r.problems.length || r.small.length || /unloaded|error/.test(r.fonts);
      console.log(`  ${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} smallest text ${r.smallest}px, ink x ${ink.minX} to ${ink.maxX}${f === 'square' ? `, ${ink.bands.length} bands, worst centre offset ${Math.max(...ink.bands.map((b) => Math.abs(b.off))).toFixed(1)}px` : ''}`);
      for (const p of r.problems) console.log('       -', p);
      if (r.small.length) console.log('       - text under 26px:', r.small.length);
      if (bad) failed = true;
      await page.close();
    }
  }
}
await browser.close();
if (failed) process.exit(1);
