// The initiatives, as data. One source for the website (home section, /initiatives/, and each initiative's own page at
// acesside.com/<slug>) and for the social posts (tools/make-initiative-posts.mjs).
//
// Nothing here is rendered without being checked: a slug must be a clean web address and must never collide with an
// existing page or a reserved word, because initiatives live at the top level (acesside.com/greecon).
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { esc } from './layout.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const raw = JSON.parse(readFileSync(join(here, 'initiatives.json'), 'utf8')).initiatives;

// Top-level addresses that already mean something. An initiative may not use them.
export const RESERVED = [
  'initiatives', 'divisions', 'call', 'membership', 'accountability', 'legal', 'privacy', 'accessibility',
  'doctrine', 'contact', 'thanks', 'oath', 'join', 'signal', 'terms', 'privacy-policy', 'security',
  'assets', 'admin', 'api', 'login', 'robots', 'sitemap', 'favicon', 'index', '404',
];

const problems = [];
const seen = new Set();
for (const i of raw) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug || '')) problems.push(`"${i.slug}": a slug is lower-case letters, digits and single hyphens`);
  if (RESERVED.includes(i.slug)) problems.push(`"${i.slug}" is a reserved address (it would collide with a page or a redirect)`);
  if (seen.has(i.slug)) problems.push(`"${i.slug}" is used twice`);
  seen.add(i.slug);
  if (!i.name || !i.stage) problems.push(`"${i.slug}": needs a name and a stage`);
  if (!i.aim && !i.summary) problems.push(`"${i.slug}": needs an aim (for its own page) or a summary`);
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
  const more = i.hasPage ? `\n<a class="initiative__more" href="/${i.slug}/">About ${esc(i.name)}</a>` : '';
  return `<article class="initiative">
<p class="initiative__label">${i.main ? 'Our main initiative' : 'Initiative'}</p>
<h3>${esc(i.name)}</h3>
<p>${esc(i.lede)}</p>
<p class="initiative__status">${esc(i.stage)}</p>${more}
</article>`;
}
