#!/usr/bin/env node
// Renders the Ace's Side introduction post: the logo in the middle, one paragraph under it.
// Three colour versions (light, night, primary) x two sizes (1080x1350, 1080x1080), plus caption and alt text.
//
//   node tools/make-introduction-post.mjs
//
// Words are in brand/social/introduction/introduction.json. Output: brand/social/introduction/out/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { leaks } from './guard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/introduction');
const out = join(dir, 'out');
const { chromium } = createRequire(import.meta.url)('playwright');
const words = JSON.parse(readFileSync(join(dir, 'introduction.json'), 'utf8'));
const emblemPath = readFileSync(join(root, 'brand/aces-side-emblem.svg'), 'utf8').match(/ d="([^"]+)"/)?.[1];
if (!emblemPath) throw new Error('Emblem path not found in brand/aces-side-emblem.svg');

// Same banned words as the website's verifier (tools/verify.mjs).
const BANNED = /\b(avengers?|marvel|assemble|armies|army|soldiers?|troops?|empire|conquest|dominion|save the world|heroes|super-?heroes?|superpowers?|mightiest|destiny|awakened|the chosen|chosen (one|ones|few|people))\b/i;
const caption = `${words.captionLead}\n\n${words.captionRest}\n\n${words.link}\n\n${words.hashtags.map((h) => '#' + h).join(' ')}\n`;
const alt = `The Ace's Side logo, the Emblem beside the name, centred. Below it: ${words.paragraph}`;

let failed = false;
if (!`${words.captionLead} ${words.captionRest}`.toLowerCase().includes(words.paragraph.toLowerCase().replace(/^a leadership alliance/, 'leadership alliance').slice(0, 60))) { console.log('FAIL: the caption does not carry the same message as the paragraph'); process.exit(1); }
const all = [words.paragraph, words.captionLead, words.captionRest, caption, alt].join('\n');
if (leaks(all)) { console.log('FAIL: contains a term the founders keep confidential (tools/guard.mjs). Nothing rendered.'); process.exit(1); }
if (BANNED.test(all)) { console.log(`FAIL: banned word in the copy: ${all.match(BANNED)[0]}`); process.exit(1); }
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'caption.txt'), caption);
writeFileSync(join(out, 'alt-text.txt'), alt + '\n');
console.log(`Introduction  (caption: first sentence ${words.captionLead.length} characters, ${words.hashtags.length} hashtags)`);

const browser = await chromium.launch();
for (const f of ['portrait', 'square']) {
  const [w, h] = f === 'portrait' ? [1080, 1350] : [1080, 1080];
  for (const v of ['light', 'night', 'primary']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.addInitScript((data) => { window.INTRO = data; }, { paragraph: words.paragraph, emblemPath });
    await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}&f=${f}`);
    await page.evaluate(() => window.__ready);
    const r = await page.evaluate(() => {
      const M = 96, problems = [];
      const s = document.querySelector('.slide'), sb = s.getBoundingClientRect(), cx = sb.left + sb.width / 2;
      const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const logo = document.querySelector('.logo'), lb = logo.getBoundingClientRect();
      const p = document.querySelector('p.intro'), pb = p.getBoundingClientRect();
      const span = logo.querySelector('span');
      // margins
      for (const [name, b] of [['logo', lb], ['paragraph', pb]]) {
        const L = b.left - sb.left, R = sb.right - b.right, T = b.top - sb.top, B = sb.bottom - b.bottom;
        if (L < M - 1 || R < M - 1 || T < M - 1 || B < M - 1) problems.push(`${name} inside the margin (L${Math.round(L)} R${Math.round(R)} T${Math.round(T)} B${Math.round(B)})`);
      }
      // centred: the logo block and the paragraph on the vertical centre line, the whole block in the middle of the picture
      if (Math.abs((lb.left + lb.right) / 2 - cx) > 2) problems.push('the logo is not centred');
      if (Math.abs((pb.left + pb.right) / 2 - cx) > 2) problems.push('the paragraph is not centred');
      const top = lb.top - sb.top, bottom = sb.bottom - pb.bottom;
      if (Math.abs(top - bottom) > 4) problems.push(`the block is not in the middle of the picture (space above ${Math.round(top)}, below ${Math.round(bottom)})`);
      if (lb.bottom > pb.top) problems.push('the logo and the paragraph overlap');
      // one paragraph, no repeated name, brand typography
      if (document.querySelectorAll('.slide p').length !== 1) problems.push('there must be exactly one paragraph');
      if (/ace.{0,2}s\s*side/i.test(p.textContent)) problems.push('"Ace\u2019s Side" is repeated in the paragraph; the logo already carries it');
      const wm = getComputedStyle(span), ls = parseFloat(wm.letterSpacing) / parseFloat(wm.fontSize);
      if (fam(span) !== 'Michroma') problems.push(`the name in the logo is ${fam(span)}, not Michroma`);
      if (!(ls >= 0.10 && ls <= 0.14)) problems.push(`the name's letter-spacing is ${(ls * 100).toFixed(1)}% (brand: about 12%)`);
      if (fam(p) !== 'Inter' || getComputedStyle(p).fontWeight !== '400') problems.push('the paragraph must be Inter Regular');
      const pfs = parseFloat(getComputedStyle(p).fontSize), nfs = parseFloat(wm.fontSize);
      if (pfs < 26 || nfs < 26) problems.push(`text under 26px (paragraph ${pfs}, name ${nfs})`);
      const lines = Math.round(pb.height / parseFloat(getComputedStyle(p).lineHeight));
      return { problems, lines, logoW: Math.round(lb.width), fonts: [...document.fonts].map((x) => `${x.family}:${x.status}`).join(' ') };
    });
    await (await page.$('.slide')).screenshot({ path: join(out, `ace-side-introduction-${v}-${w}x${h}.png`) });
    const bad = r.problems.length || /unloaded|error/.test(r.fonts);
    console.log(`  ${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} logo ${r.logoW}px wide, paragraph ${r.lines} lines`);
    for (const p of r.problems) console.log('       -', p);
    if (bad) failed = true;
    await page.close();
  }
}
await browser.close();
if (failed) process.exit(1);
