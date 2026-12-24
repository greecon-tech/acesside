#!/usr/bin/env node
// Renders the holiday greeting as an Instagram Story video: 1080x1920 (9:16), 30 fps, H.264 MP4 with a silent audio track.
//
//   node tools/make-greeting-video.mjs               Night version (Bone on Void)
//   V=light,night,primary node tools/make-greeting-video.mjs     any of the three approved colour versions
//   KEEP_FRAMES=1 ...                                keep the PNG frames (in a temp folder, printed)
//
// Words and the year are in brand/social/greeting/greeting.json; marks and names come from src/initiatives.json.
// Every frame is rendered by stepping the template's clock (window.setT), so the video is exactly reproducible.
// Checks (the render stops if one fails): Story safe zone (nothing above y 250 or below y 1580, nothing within 96px of the
// sides), everything centred, Brand Book typography, marks in one ink colour, scenes never on screen together,
// confidential-term guard and banned words on the copy, and the finished file's format (Instagram Story: H.264 MP4,
// 1080x1920, 30 fps, 15 seconds at most per card).
import { readFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { leaks } from './guard.mjs';
import { initiatives } from '../src/initiatives.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'brand/social/greeting'), out = join(dir, 'out');
const { chromium } = createRequire(import.meta.url)('playwright');
const g = JSON.parse(readFileSync(join(dir, 'greeting.json'), 'utf8'));
const VERSIONS = (process.env.V || 'night').split(',').map((s) => s.trim());
if (VERSIONS.some((v) => !['light', 'night', 'primary'].includes(v))) throw new Error('V must be light, night, primary or a comma list');

const W = 1080, H = 1920, FPS = 30, DURATION = 12.5, ZONE = { top: 250, bottom: 1580, side: 96 };
// seconds. Scenes follow each other with a gap; the last scene holds to the end.
const timeline = {
  s1: { title: 0.5, rule: 1.3, year: 1.6, line: 2.3, out: 4.6 },
  s2: { label: 5.5, first: 5.8, step: 0.5, out: 8.9 },
  s3: { logo: 9.7 },
};
const HOLD = { s1: 4.2, s2: 8.5, s3: DURATION - 0.1 };

// ---- words and data --------------------------------------------------------------------------------------------------
const emblemPath = readFileSync(join(root, 'brand/aces-side-emblem.svg'), 'utf8').match(/ d="([^"]+)"/)?.[1];
if (!emblemPath) throw new Error('Emblem path not found in brand/aces-side-emblem.svg');
const chosen = g.initiatives.map((slug) => {
  const i = initiatives.find((x) => x.slug === slug);
  if (!i) throw new Error(`"${slug}" is not in src/initiatives.json`);
  if (!i.mark) throw new Error(`"${slug}" has no mark`);
  return { slug, name: i.name, mark: `../initiatives/marks/${i.mark}`, height: g.markHeights?.[slug] ?? 128 };
});
const BANNED = /\b(avengers?|marvel|assemble|armies|army|soldiers?|troops?|empire|conquest|dominion|save the world|heroes|super-?heroes?|superpowers?|mightiest|destiny|awakened|the chosen|chosen (one|ones|few|people))\b/i;
const copy = [...g.title, String(g.year), g.line, g.label, ...chosen.map((c) => c.name)].join('\n');
if (leaks(copy)) { console.log('FAIL: contains a term the founders keep confidential (tools/guard.mjs). Nothing rendered.'); process.exit(1); }
if (BANNED.test(copy)) { console.log(`FAIL: banned word in the copy: ${copy.match(BANNED)[0]}`); process.exit(1); }
if (/ace.{0,2}s\s*side/i.test(copy)) { console.log('FAIL: "Ace’s Side" is in the text; the logo carries the name'); process.exit(1); }
if (/timeless/i.test(copy)) { console.log('FAIL: "Timeless" was removed from the brand voice'); process.exit(1); }
mkdirSync(out, { recursive: true });

// ---- checks run inside the page, with the clock held at the end of each scene ------------------------------------
const checkScene = ({ scene, v, expect, ZONE }) => {
  const problems = [];
  const S = document.querySelector('.' + scene), box = (el) => el.getBoundingClientRect(), cx = 540;
  const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
  const textBox = (el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    const b = r.getBoundingClientRect(), ls = parseFloat(getComputedStyle(el).letterSpacing) || 0;
    return { left: b.left, right: b.right - ls, top: b.top, bottom: b.bottom };
  };
  const parts = [];   // [name, extent]
  const display = [], message = [];
  if (scene === 's1') {
    const h1 = S.querySelector('h1'), year = S.querySelector('.year'), line = S.querySelector('.line'), rule = S.querySelector('.rule');
    if (h1.innerText.replace(/\s+/g, ' ').trim().toLowerCase() !== expect.title.toLowerCase()) problems.push('the greeting must read "' + expect.title + '"');
    if (year.textContent !== String(expect.year)) problems.push('the year must read ' + expect.year);
    if (line.textContent !== expect.line) problems.push('the line must read "' + expect.line + '"');
    // a two-line title: each line centred on its own
    const r = document.createRange(); r.selectNodeContents(h1);
    const lines = [...r.getClientRects()].filter((q) => q.width > 4);
    const rows = []; for (const q of lines) { const row = rows.find((x) => Math.abs(x.top - q.top) < 4); if (row) { row.left = Math.min(row.left, q.left); row.right = Math.max(row.right, q.right); } else rows.push({ top: q.top, bottom: q.bottom, left: q.left, right: q.right }); }
    const ls = parseFloat(getComputedStyle(h1).letterSpacing);
    rows.forEach((row, i) => parts.push([`title line ${i + 1}`, { left: row.left, right: row.right - ls, top: row.top, bottom: row.bottom }]));
    parts.push(['rule', box(rule)], ['year', textBox(year)], ['line', textBox(line)]);
    display.push(h1, year); message.push(line);
    if (parseFloat(getComputedStyle(h1).fontSize) > 104) problems.push('the greeting is bigger than 104px');
  } else if (scene === 's2') {
    const label = S.querySelector('.label'), its = [...S.querySelectorAll('.item')];
    if (label.textContent !== expect.label) problems.push('the label must read "' + expect.label + '"');
    if (its.length !== expect.names.length) problems.push('expected ' + expect.names.length + ' initiatives, found ' + its.length);
    parts.push(['label', textBox(label)]); display.push(label);
    its.forEach((li, i) => {
      const im = li.querySelector('img'), nm = li.querySelector('.name');
      if (nm.textContent !== expect.names[i]) problems.push(`item ${i + 1} must be ${expect.names[i]}`);
      if (!im.naturalWidth) problems.push(`the mark of ${expect.names[i]} did not load`);
      if (getComputedStyle(im).filter !== `url("#mono-${v}")`) problems.push(`the mark of ${expect.names[i]} is not drawn in the single ink colour`);
      parts.push([`mark ${expect.names[i]}`, box(im)], [`name ${expect.names[i]}`, textBox(nm)]); display.push(nm);
    });
  } else {
    const lg = S.querySelector('.logo'), sp = lg.querySelector('span'), sv = lg.querySelector('svg');
    if (sp.textContent !== 'ACE’S SIDE') problems.push('the logo name must read ACE’S SIDE');
    parts.push(['logo', { left: box(sv).left, right: textBox(sp).right, top: box(sv).top, bottom: box(sv).bottom }]);
    display.push(sp);
  }
  for (const [n, b] of parts) {
    if (Math.abs((b.left + b.right) / 2 - cx) > 2) problems.push(`${n} is not centred (off by ${((b.left + b.right) / 2 - cx).toFixed(1)}px)`);
    if (b.left < ZONE.side - 1 || b.right > 1080 - ZONE.side + 1) problems.push(`${n} is closer than ${ZONE.side}px to a side`);
    if (b.top < ZONE.top || b.bottom > ZONE.bottom) problems.push(`${n} is outside the Story safe zone (y ${Math.round(b.top)} to ${Math.round(b.bottom)}; allowed ${ZONE.top} to ${ZONE.bottom})`);
  }
  const sorted = parts.slice().sort((a, b) => a[1].top - b[1].top);
  for (let i = 1; i < sorted.length; i++) if (!(sorted[i][0].startsWith('title') && sorted[i - 1][0].startsWith('title')) && sorted[i][1].top - sorted[i - 1][1].bottom < 20) problems.push(`${sorted[i - 1][0]} and ${sorted[i][0]} are closer than 20px`);
  for (const el of display) {
    const cs = getComputedStyle(el), ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize);
    if (fam(el) !== 'Michroma') problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is ${fam(el)}, not Michroma`);
    if (cs.textTransform !== 'uppercase' && el.textContent.trim() !== el.textContent.trim().toUpperCase()) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is not in capitals`);
    if (!(ls >= 0.10 && ls <= 0.14)) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" letter-spacing is ${(ls * 100).toFixed(1)}% (brand: about 12%)`);
    if (parseFloat(cs.fontSize) < 26) problems.push(`display text "${el.textContent.trim().slice(0, 14)}" is under 26px`);
  }
  for (const el of message) {
    if (fam(el) !== 'Inter' || getComputedStyle(el).fontWeight !== '400') problems.push('message text must be Inter Regular');
    if (parseFloat(getComputedStyle(el).fontSize) < 26) problems.push('message text is under 26px');
  }
  const faces = new Set([...S.querySelectorAll('h1,.year,.line,.label,.name,.logo span')].map(fam));
  if (faces.size > 2) problems.push('more than two typefaces: ' + [...faces].join(', '));
  return problems;
};
const visibleScenes = () => ['s1', 's2', 's3'].filter((s) => [...document.querySelectorAll(`.${s} .a`)].some((e) => parseFloat(e.style.opacity) > 0.02));

// ---- render ----------------------------------------------------------------------------------------------------------
const browser = await chromium.launch();
let failed = false;
for (const v of VERSIONS) {
  const frames = process.env.FRAMES_DIR || mkdtempSync(join(tmpdir(), 'greeting-'));
  mkdirSync(frames, { recursive: true });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.addInitScript((data) => { window.GREETING = data; }, { ...g, initiatives: chosen, emblemPath, timeline });
  await page.goto(pathToFileURL(join(dir, 'template.html')).href + `?v=${v}`);
  await page.evaluate(() => window.__ready);
  const problems = [];
  const N = Math.round(DURATION * FPS);
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    const vis = await page.evaluate(({ t, fn }) => { window.setT(t); return new Function('return ' + fn)()(); }, { t, fn: visibleScenes.toString() });
    if (vis.length > 1) problems.push(`two scenes on screen together at ${t.toFixed(2)}s: ${vis.join(', ')}`);
    await page.screenshot({ path: join(frames, `f${String(f).padStart(4, '0')}.png`) });
    if (Object.values(HOLD).some((h) => Math.abs(h - t) < 1 / FPS / 2)) {
      const scene = Object.entries(HOLD).find(([, h]) => Math.abs(h - t) < 1 / FPS / 2)[0];
      problems.push(...(await page.evaluate(`(${checkScene.toString()})(${JSON.stringify({ scene, v, ZONE, expect: { title: g.title.join(' '), year: g.year, line: g.line, label: g.label, names: chosen.map((c) => c.name) } })})`)).map((p) => `${scene}: ${p}`));
      // pixels: all ink of the scene sits inside the safe zone
      const ink = await page.evaluate(async (b64) => {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
        let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) { const i = (y * c.width + xx) * 4; if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        return { x0, x1, y0, y1 };
      }, (await page.screenshot()).toString('base64'));
      if (ink.y0 < ZONE.top || ink.y1 > ZONE.bottom || ink.x0 < ZONE.side || ink.x1 > W - ZONE.side) problems.push(`${scene}: ink at x ${ink.x0}-${ink.x1}, y ${ink.y0}-${ink.y1} leaves the safe zone`);
      console.log(`  ${v.padEnd(7)} ${scene} held at ${t.toFixed(1)}s: ink x ${ink.x0}-${ink.x1}, y ${ink.y0}-${ink.y1}`);
    }
  }
  await page.close();
  const file = join(out, `happy-holidays-${g.year}-story-${v}.mp4`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(frames, 'f%04d.png'),
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(DURATION),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', String(FPS),
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-crf', '16', '-preset', 'slow',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', file]);
  if (process.env.KEEP_FRAMES) console.log(`  frames kept in ${frames}`); else rmSync(frames, { recursive: true, force: true });
  // the finished file, as Instagram will see it
  const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
  const vs = p.streams.find((s) => s.codec_type === 'video'), as = p.streams.find((s) => s.codec_type === 'audio'), dur = parseFloat(p.format.duration);
  const [n, d] = vs.avg_frame_rate.split('/').map(Number), fps = n / d;
  if (vs.codec_name !== 'h264') problems.push(`codec is ${vs.codec_name}, not h264`);
  if (vs.width !== W || vs.height !== H) problems.push(`size is ${vs.width}x${vs.height}, not ${W}x${H}`);
  if (Math.abs(fps - FPS) > 0.01) problems.push(`frame rate is ${fps}, not ${FPS}`);
  if (vs.pix_fmt !== 'yuv420p') problems.push(`pixel format is ${vs.pix_fmt}, not yuv420p`);
  if (!as) problems.push('no audio track (Instagram accepts silent video, but one is added for upload tools that expect it)');
  if (dur > 15) problems.push(`${dur.toFixed(1)}s is over the 15 second Story card`);
  if (Math.abs(dur - DURATION) > 0.15) problems.push(`duration is ${dur.toFixed(2)}s, expected ${DURATION}s`);
  const mb = statSync(file).size / 1048576;
  if (mb > 100) problems.push(`file is ${mb.toFixed(0)} MB`);
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${file.replace(root + '/', '')}  ${vs.width}x${vs.height} ${fps}fps ${dur.toFixed(2)}s ${vs.codec_name}/${vs.pix_fmt}${as ? '/' + as.codec_name : ''} ${mb.toFixed(1)} MB`);
  for (const pr of [...new Set(problems)]) console.log('       - ' + pr);
  if (problems.length) failed = true;
}
await browser.close();
process.exit(failed ? 1 : 0);
