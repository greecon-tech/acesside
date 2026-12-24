#!/usr/bin/env node
// Renders the holiday greeting as an Instagram Story video: 1080x1920 (9:16), 30 fps, 14 s, H.264 MP4 with its music.
//
//   node tools/make-greeting-music.mjs               once: composes the music (brand/social/greeting/music/)
//   node tools/make-greeting-video.mjs               Night version (Bone on Void)
//   V=light,night,primary node tools/make-greeting-video.mjs     any of the three approved colour versions
//   KEEP_FRAMES=1 FRAMES_DIR=/some/dir ...           keep the PNG frames
//
// Words are in brand/social/greeting/greeting.json; marks and names come from src/initiatives.json.
// Every frame is rendered by stepping the template's clock (window.setT), so the video is exactly reproducible.
// Checks (the render stops if one fails): the Story safe zone (nothing above y 250 or below y 1580, nothing within 96px of the
// sides) measured on the real pixels of one held frame per scene with the drifting light switched off; everything centred; marks
// and names clear of each other and of the connecting lines; Brand Book typography; marks in one ink colour; scenes never on screen
// together; the confidential-term guard and banned words on the copy; the finished file's format (Instagram Story: H.264 MP4,
// 1080x1920, 30 fps, 15 seconds at most per card) and the music's loudness and peak.
import { readFileSync, mkdirSync, mkdtempSync, rmSync, statSync, existsSync } from 'node:fs';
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
const music = join(dir, 'music/happy-holidays-music.wav');
if (!existsSync(music)) throw new Error('The music is missing: run  node tools/make-greeting-music.mjs  first');

const W = 1080, H = 1920, FPS = 30, DURATION = 14.0, ZONE = { top: 250, bottom: 1580, side: 96 };
// seconds. The same moments the music's bells are placed on (tools/make-greeting-music.mjs).
const timeline = {
  s1: { title: 0.6, stagger: 0.075, sweep: 2.1, rule: 2.7, line: 2.9, out: 5.6 },
  s2: { hub: 6.5, ripple: 6.7, label: 6.7, spokes: 7.2, stepSpoke: 0.2, nodes: 7.4, stepNode: 0.4, out: 10.2 },
  s3: { glide: 10.2, word: 11.3 },
};
const HOLD = { s1: 5.3, s2: 9.9, s3: DURATION - 0.1 };

// ---- words and data --------------------------------------------------------------------------------------------------
const emblemPath = readFileSync(join(root, 'brand/aces-side-emblem.svg'), 'utf8').match(/ d="([^"]+)"/)?.[1];
if (!emblemPath) throw new Error('Emblem path not found in brand/aces-side-emblem.svg');
if (g.layout.nodes.length !== g.initiatives.length) throw new Error('greeting.json: one layout node per initiative');
const chosen = g.initiatives.map((slug) => {
  const i = initiatives.find((x) => x.slug === slug);
  if (!i) throw new Error(`"${slug}" is not in src/initiatives.json`);
  if (!i.mark) throw new Error(`"${slug}" has no mark`);
  return { slug, name: i.name, mark: `../initiatives/marks/${i.mark}`, height: g.markHeights?.[slug] ?? 128 };
});
const BANNED = /\b(avengers?|marvel|assemble|armies|army|soldiers?|troops?|empire|conquest|dominion|save the world|heroes|super-?heroes?|superpowers?|mightiest|destiny|awakened|the chosen|chosen (one|ones|few|people))\b/i;
const copy = [...g.title, g.line, g.label, ...chosen.map((c) => c.name)].join('\n');
if (leaks(copy)) { console.log('FAIL: contains a term the founders keep confidential (tools/guard.mjs). Nothing rendered.'); process.exit(1); }
if (BANNED.test(copy)) { console.log(`FAIL: banned word in the copy: ${copy.match(BANNED)[0]}`); process.exit(1); }
if (/ace.{0,2}s\s*side/i.test(copy)) { console.log('FAIL: "Ace’s Side" is in the text; the logo carries the name'); process.exit(1); }
if (/timeless/i.test(copy)) { console.log('FAIL: "Timeless" was removed from the brand voice'); process.exit(1); }
if (/\b20\d\d\b/.test(copy)) { console.log('FAIL: the greeting carries no year'); process.exit(1); }
mkdirSync(out, { recursive: true });

// ---- checks run inside the page, with the clock held at the end of each scene ------------------------------------
const checkScene = ({ scene, v, expect, ZONE }) => {
  const problems = [];
  const box = (el) => el.getBoundingClientRect(), cx = 540;
  const fam = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
  const textBox = (el) => {
    const r = document.createRange(); r.selectNodeContents(el);
    const b = r.getBoundingClientRect(), ls = parseFloat(getComputedStyle(el).letterSpacing) || 0;
    return { left: b.left, right: b.right - ls, top: b.top, bottom: b.bottom };
  };
  const parts = [], display = [], message = [], centred = [];   // parts: [name, extent]; centred: names that must sit on the centre line
  if (scene === 's1') {
    const h1 = document.querySelector('h1'), line = document.querySelector('.line'), rule = document.querySelector('.rule');
    if (h1.innerText.replace(/\s+/g, ' ').trim().toLowerCase() !== expect.title.toLowerCase()) problems.push('the greeting must read "' + expect.title + '"');
    if (line.textContent !== expect.line) problems.push('the line must read "' + expect.line + '"');
    const ls = parseFloat(getComputedStyle(h1).letterSpacing);
    [...h1.querySelectorAll('.ln')].forEach((ln, i) => { const b = box(ln); parts.push([`title line ${i + 1}`, { left: b.left, right: b.right - ls, top: b.top, bottom: b.bottom }]); centred.push(`title line ${i + 1}`); });
    parts.push(['rule', box(rule)], ['line', textBox(line)]); centred.push('rule', 'line');
    display.push(h1); message.push(line);
    if (parseFloat(getComputedStyle(h1).fontSize) > 104) problems.push('the greeting is bigger than 104px');
    for (const c of h1.querySelectorAll('.ch')) { const cs = getComputedStyle(c); if (cs.opacity !== '1' || cs.transform !== 'none' || cs.filter !== 'none' || cs.textShadow !== 'none') { problems.push('the letters are not at rest'); break; } }
  } else if (scene === 's2') {
    const label = document.querySelector('.label'), nodes = [...document.querySelectorAll('.node')], hubEl = document.querySelector('.emblem');
    if (label.textContent !== expect.label) problems.push('the label must read "' + expect.label + '"');
    if (nodes.length !== expect.names.length) problems.push('expected ' + expect.names.length + ' initiatives, found ' + nodes.length);
    parts.push(['label', textBox(label)]); display.push(label); centred.push('label');
    nodes.forEach((nd, i) => {
      const im = nd.querySelector('img'), nm = nd.querySelector('.name'), want = expect.layout.nodes[i].x;
      if (nm.textContent !== expect.names[i]) problems.push(`item ${i + 1} must be ${expect.names[i]}`);
      if (!im.naturalWidth) problems.push(`the mark of ${expect.names[i]} did not load`);
      if (getComputedStyle(im).filter !== `url("#mono-${v}")`) problems.push(`the mark of ${expect.names[i]} is not drawn in the single ink colour`);
      const mb = box(im), nb = textBox(nm);
      if (Math.abs((mb.left + mb.right) / 2 - want) > 2) problems.push(`the mark of ${expect.names[i]} is not on its place (off by ${((mb.left + mb.right) / 2 - want).toFixed(1)}px)`);
      if (Math.abs((nb.left + nb.right) / 2 - want) > 2) problems.push(`the name ${expect.names[i]} is not centred under its mark (off by ${((nb.left + nb.right) / 2 - want).toFixed(1)}px)`);
      parts.push([`mark ${expect.names[i]}`, mb], [`name ${expect.names[i]}`, nb]); display.push(nm);
    });
    const he = box(hubEl); parts.push(['emblem', he]); centred.push('emblem');
    const xs = nodes.map((nd) => { const b = box(nd.querySelector('img')); return (b.left + b.right) / 2; });
    if (xs.length === 3 && Math.abs((xs[1] + xs[2]) / 2 - cx) > 2) problems.push('the two lower initiatives are not symmetrical around the centre line');
    if (Math.abs(xs[0] - cx) > 2) problems.push('the top initiative is not on the centre line');
    // the connecting lines stay clear of every mark, name and the Emblem
    const dist = (px, py, b) => Math.hypot(Math.max(b.left - px, 0, px - b.right), Math.max(b.top - py, 0, py - b.bottom));
    (window.__spokes || []).forEach((s, i) => { let m = 1e9; for (let k = 0; k <= 60; k++) { const px = s.x1 + (s.x2 - s.x1) * k / 60, py = s.y1 + (s.y2 - s.y1) * k / 60; for (const [, b] of parts) m = Math.min(m, dist(px, py, b)); } if (m < 12) problems.push(`line ${i + 1} comes within ${m.toFixed(1)}px of a mark, name or the Emblem`); });
  } else {
    const word = document.querySelector('.logo span'), em = document.querySelector('.emblem');
    if (word.textContent !== 'ACE’S SIDE') problems.push('the logo name must read ACE’S SIDE');
    const eb = box(em), wb = textBox(word);
    parts.push(['logo', { left: eb.left, right: wb.right, top: eb.top, bottom: eb.bottom }]); centred.push('logo'); display.push(word);
    if (Math.abs(parseFloat(em.style.height) - 190) > 1) problems.push('the Emblem is not at its logo size');
    if (Math.abs((eb.top + eb.bottom) / 2 - (wb.top + wb.bottom) / 2) > 3) problems.push('the name is not level with the Emblem');
  }
  for (const [n, b] of parts) {
    if (centred.includes(n) && Math.abs((b.left + b.right) / 2 - cx) > 2) problems.push(`${n} is not centred (off by ${((b.left + b.right) / 2 - cx).toFixed(1)}px)`);
    if (b.left < ZONE.side - 1 || b.right > 1080 - ZONE.side + 1) problems.push(`${n} is closer than ${ZONE.side}px to a side`);
    if (b.top < ZONE.top || b.bottom > ZONE.bottom) problems.push(`${n} is outside the Story safe zone (y ${Math.round(b.top)} to ${Math.round(b.bottom)}; allowed ${ZONE.top} to ${ZONE.bottom})`);
  }
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const [an, a] = parts[i], [bn, b] = parts[j];
    if (an.startsWith('title') && bn.startsWith('title')) continue;   // the two lines of one title
    if (a.left - 20 < b.right && b.left - 20 < a.right && a.top - 20 < b.bottom && b.top - 20 < a.bottom) problems.push(`${an} and ${bn} are closer than 20px`);
  }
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
  const faces = new Set([...document.querySelectorAll('h1,.line,.label,.name,.logo span')].map(fam));
  if (faces.size > 2) problems.push('more than two typefaces: ' + [...faces].join(', '));
  return problems;
};
const visibleScenes = () => ['s1', 's2', 's3'].filter((s) => [...document.querySelectorAll(`[data-g="${s}"]`)].some((e) => parseFloat(e.style.opacity) > 0.02));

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
    const hit = Object.entries(HOLD).find(([, h]) => Math.abs(h - t) < 1 / FPS / 2);
    if (hit) {
      const scene = hit[0];
      problems.push(...(await page.evaluate(`(${checkScene.toString()})(${JSON.stringify({ scene, v, ZONE, expect: { title: g.title.join(' '), line: g.line, label: g.label, names: chosen.map((c) => c.name), layout: g.layout } })})`)).map((p) => `${scene}: ${p}`));
      // pixels, with the drifting light and the glow switched off: all information sits inside the safe zone
      await page.evaluate(() => { for (const s of ['.sky', '.glow']) document.querySelector(s).style.display = 'none'; });
      const bare = (await page.screenshot()).toString('base64');
      await page.evaluate(() => { for (const s of ['.sky', '.glow']) document.querySelector(s).style.display = ''; });
      const ink = await page.evaluate(async (b64) => {
        const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
        let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) { const i = (y * c.width + xx) * 4; if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        return { x0, x1, y0, y1, off: (x0 + x1 + 1) / 2 - c.width / 2 };
      }, bare);
      if (ink.y0 < ZONE.top || ink.y1 > ZONE.bottom || ink.x0 < ZONE.side || ink.x1 > W - ZONE.side) problems.push(`${scene}: ink at x ${ink.x0}-${ink.x1}, y ${ink.y0}-${ink.y1} leaves the safe zone`);
      // s1 and s3: the whole picture is one centred block. s2: the three names differ in width, so the outer edges differ a little;
      // each mark and name is already checked on its own place above, so here only the balance of the edges (16px at most).
      if (Math.abs(ink.off) > (scene === 's2' ? 8 : 3)) problems.push(`${scene}: the picture's ink is ${ink.off.toFixed(1)}px off the centre line`);
      console.log(`  ${v.padEnd(7)} ${scene} held at ${t.toFixed(1)}s: ink x ${ink.x0}-${ink.x1}, y ${ink.y0}-${ink.y1}, ${ink.off.toFixed(1)}px off centre`);
    }
  }
  await page.close();
  const file = join(out, `happy-holidays-story-${v}.mp4`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(frames, 'f%04d.png'), '-i', music, '-t', String(DURATION),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-r', String(FPS),
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-crf', '15', '-preset', 'slow',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', file]);
  if (process.env.KEEP_FRAMES) console.log(`  frames kept in ${frames}`); else rmSync(frames, { recursive: true, force: true });
  // the finished file, as Instagram will see it
  const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]));
  const vs = p.streams.find((s) => s.codec_type === 'video'), as = p.streams.find((s) => s.codec_type === 'audio'), dur = parseFloat(p.format.duration);
  const [n, d] = vs.avg_frame_rate.split('/').map(Number), fps = n / d;
  if (vs.codec_name !== 'h264') problems.push(`codec is ${vs.codec_name}, not h264`);
  if (vs.width !== W || vs.height !== H) problems.push(`size is ${vs.width}x${vs.height}, not ${W}x${H}`);
  if (Math.abs(fps - FPS) > 0.01) problems.push(`frame rate is ${fps}, not ${FPS}`);
  if (vs.pix_fmt !== 'yuv420p') problems.push(`pixel format is ${vs.pix_fmt}, not yuv420p`);
  if (!as) problems.push('no audio track');
  if (dur > 15) problems.push(`${dur.toFixed(1)}s is over the 15 second Story card`);
  if (Math.abs(dur - DURATION) > 0.15) problems.push(`duration is ${dur.toFixed(2)}s, expected ${DURATION}s`);
  const mb = statSync(file).size / 1048576;
  if (mb > 100) problems.push(`file is ${mb.toFixed(0)} MB`);
  let loud = '';
  if (as) {
    const log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -vn -af ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8' });
    const sm = log.slice(log.lastIndexOf('Summary:')), I = parseFloat(sm.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]), pk = parseFloat(sm.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
    loud = `, music ${I} LUFS / peak ${pk} dBFS`;
    if (!(I > -19 && I < -13)) problems.push(`the music is ${I} LUFS; social media sits around -16`);
    if (!(pk <= -1)) problems.push(`the music peaks at ${pk} dBFS (limit -1)`);
  }
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${v.padEnd(7)} ${file.replace(root + '/', '')}  ${vs.width}x${vs.height} ${fps}fps ${dur.toFixed(2)}s ${vs.codec_name}/${vs.pix_fmt}${as ? '/' + as.codec_name : ''} ${mb.toFixed(1)} MB${loud}`);
  for (const pr of [...new Set(problems)]) console.log('       - ' + pr);
  if (problems.length) failed = true;
}
await browser.close();
process.exit(failed ? 1 : 0);
