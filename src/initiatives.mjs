// The initiatives, as data. One source for the website (home section, /initiatives/, and each initiative's own page at
// acesside.com/initiatives/<slug>) and for the social posts (tools/make-initiative-posts.mjs).
//
// Each initiative with an aim has its own page at /initiatives/<slug>/ (acesside.com/initiatives/greecon). Because they all
// live under /initiatives/, a slug can never collide with another page of the site. Nothing is rendered unchecked:
// a slug must be a clean web address and used once.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { esc } from './layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const raw = JSON.parse(readFileSync(join(here, 'initiatives.json'), 'utf8')).initiatives;

export const MARK_SCALES = [1, 0.9, 0.8, 0.75, 0.7, 0.6];
const problems = [];
const seen = new Set();
for (const i of raw) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug || '')) problems.push(`"${i.slug}": a slug is lower-case letters, digits and single hyphens`);
  if (seen.has(i.slug)) problems.push(`"${i.slug}" is used twice`);
  seen.add(i.slug);
  if (!i.name || !i.stage) problems.push(`"${i.slug}": needs a name and a stage`);
  if (!i.aim && !i.summary) problems.push(`"${i.slug}": needs an aim (for its own page) or a summary`);
  if (i.markScale !== undefined && !MARK_SCALES.includes(i.markScale)) problems.push(`"${i.slug}": markScale must be one of ${MARK_SCALES.join(', ')}`);
  if (i.mark && !existsSync(join(here, '..', 'brand/social/initiatives/marks', i.mark))) problems.push(`"${i.slug}": mark "${i.mark}" not found in brand/social/initiatives/marks/`);
}
if (problems.length) throw new Error('src/initiatives.json:\n  ' + problems.join('\n  '));

// ---- the standard words (used by the site and the social posts alike) ----------------------------------------------
export const lede = (i) => (i.aim ? `An initiative with one aim: ${i.aim}.` : i.summary);
export const statusSentence = (i) => `It is ${i.stage.toLowerCase()}.`;
export const hasPage = (i) => Boolean(i.aim);
export const initiatives = raw.map((i) => ({ ...i, hasPage: hasPage(i), lede: lede(i), statusSentence: statusSentence(i) }));

// One card, the same everywhere it appears (home page, /initiatives/).
export function initiativeCard(i) {
  const more = i.hasPage ? `\n<a class="initiative__more" href="/initiatives/${i.slug}/">About ${esc(i.name)}</a>` : '';
  return `<article class="initiative">
<p class="initiative__label">${i.main ? 'Our main initiative' : 'Initiative'}</p>
<h3>${esc(i.name)}</h3>
<p>${esc(i.lede)}</p>
<p class="initiative__status">${esc(i.stage)}</p>${more}
</article>`;
}
