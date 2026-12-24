#!/usr/bin/env node
// Renders the INITIATIVE post: only the word, in the lettering the founders supplied, in the middle of the picture.
// Three colour versions (light, night, primary) x two sizes (1080x1350, 1080x1080), plus alt text.
//
//   node tools/make-wordmark-post.mjs
//
// Source: brand/social/initiative-wordmark/ (source.jpg is the supplied image, initiative-wordmark.png its clean shape).
// Output: brand/social/initiative-wordmark/out/
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { leaks } from './guard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/initiative-wordmark');
const out = join(dir, 'out');
const { chromium } = createRequire(import.meta.url)('playwright');
// How wide the word is on the 1080px picture. Smaller = more air around it. (872 filled 81% of the width and felt heavy in a feed.)
const WORD_WIDTH = Number(process.env.WORD_WIDTH) || 540;
const OUT = process.env.WORD_OUT ? resolve(process.env.WORD_OUT) : out;
mkdirSync(OUT, { recursive: true });
// The caption is written by hand in caption.txt and checked here before it is copied to the output.
// Same banned words as the website's verifier (tools/verify.mjs).
const BANNED = /\b(avengers?|marvel|assemble|armies|army|soldiers?|troops?|empire|conquest|dominion|save the world|heroes|super-?heroes?|superpowers?|mightiest|destiny|awakened|the chosen|chosen (one|ones|few|people))\b/i;
const caption = readFileSync(join(dir, 'caption.txt'), 'utf8');
{
  const bad = [];
  if (leaks(caption)) bad.push('contains a term the founders keep confidential (tools/guard.mjs)');
  if (BANNED.test(caption)) bad.push(`banned word: ${caption.match(BANNED)[0]}`);
  if (/timeless/i.test(caption)) bad.push('"Timeless" is out: the founders ruled it unprofessional');
  const first = caption.split('\n')[0];
  if (first.length > 140) bad.push(`first line is ${first.length} characters: LinkedIn cuts a post at about 140 on a phone`);
  const tags = caption.match(/#\w+/g) || [];
  if (tags.length > 5) bad.push(`${tags.length} hashtags: keep it to 5 or fewer`);
  if (!/acesside\.com\//.test(caption)) bad.push('no link to acesside.com');
  if (bad.length) { console.log('FAIL caption.txt:\n  - ' + bad.join('\n  - ')); process.exit(1); }
  console.log(`caption ok: first line ${first.length} characters, ${tags.length} hashtags`);
}
writeFileSync(join(OUT, 'caption.txt'), caption);
writeFileSync(join(OUT, 'alt-text.txt'), 'The word INITIATIVE in capital letters, centred, and nothing else.\n');

const browser = await chromium.launch();
let failed = false;
for (const f of ['portrait', 'square']) {
  const [w, h] = f === 'portrait' ? [1080, 1350] : [1080, 1080];
  for (const v of ['light', 'night', 'primary']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}&f=${f}&w=${WORD_WIDTH}`);
    await page.evaluate(() => window.__ready);
    const r = await page.evaluate(({ v, WORD_WIDTH }) => {
      const problems = [], s = document.querySelector('.slide'), sb = s.getBoundingClientRect();
      const kids = [...s.querySelectorAll('*')].filter((e) => e.getClientRects().length);
      const img = document.querySelector('.word'), b = img.getBoundingClientRect();
      // nothing else on the picture: one visible element, no text
      if (kids.length !== 1 || kids[0] !== img) problems.push('the picture must hold the word and nothing else');
      if (s.textContent.trim()) problems.push('the picture must hold no text but the word itself');
      if (img.naturalWidth < b.width) problems.push(`the word is drawn larger (${Math.round(b.width)}px) than its source (${img.naturalWidth}px): it would blur`);
      if (Math.abs(b.width - WORD_WIDTH) > 1) problems.push(`the word is ${Math.round(b.width)}px wide, expected ${WORD_WIDTH}`);
      if (b.height < 40) problems.push(`the word is only ${Math.round(b.height)}px tall: too small to read in a feed`);
      if (Math.abs((b.left + b.right) / 2 - (sb.left + sb.right) / 2) > 1) problems.push('the word is not centred across');
      if (Math.abs((b.top + b.bottom) / 2 - (sb.top + sb.bottom) / 2) > 1) problems.push('the word is not centred down');
      if (b.left - sb.left < 96 || sb.right - b.right < 96) problems.push('the word is inside the 96px margin');
      if (getComputedStyle(img).filter !== `url("#ink-${v}")`) problems.push('the word is not drawn in the version\'s single ink colour');
      return { problems, w: Math.round(b.width), h: Math.round(b.height), src: img.naturalWidth };
    }, { v, WORD_WIDTH });
    await (await page.$('.slide')).screenshot({ path: join(OUT, `initiative-${v}-${w}x${h}.png`) });
    const bad = r.problems.length;
    console.log(`  ${bad ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${f.padEnd(8)} word ${r.w}x${r.h}px (source ${r.src}px wide)`);
    for (const p of r.problems) console.log('       -', p);
    if (bad) failed = true;
    await page.close();
  }
}
await browser.close();
if (failed) process.exit(1);
