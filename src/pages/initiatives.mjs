import { esc, btn, pageHero } from '../layout.mjs';
import { initiatives, initiativeCard } from '../initiatives.mjs';
import { initiativesNote } from '../content.mjs';

// /initiatives/ lists every initiative. Each initiative with an aim also gets its own page under it
// (acesside.com/initiatives/greecon), built from the same data and in the same standard format.
const index = {
  path: '/initiatives/',
  title: 'Initiatives',
  description: 'What Ace’s Side is working on now.',
  body: () => `
${pageHero({ eyebrow: 'Our work', title: 'Initiatives', lead: 'What Ace’s Side is working on now.' })}
<section class="band band--bone" aria-labelledby="all">
<div class="wrap">
<h2 class="vh" id="all">All initiatives</h2>
<div class="initiative-list">
${initiatives.map(initiativeCard).join('\n')}
</div>
<p class="initiatives__more">${esc(initiativesNote)}</p>
</div>
</section>
`,
};

const pages = initiatives.filter((i) => i.hasPage).map((i) => ({
  path: `/initiatives/${i.slug}/`,
  title: i.name,
  description: `${i.name}: ${i.lede}`.slice(0, 160),
  body: ({ assets }) => {
    const mark = i.mark && assets.marks[i.mark];
    return `
<section class="band band--void page-hero init-hero">
<div class="wrap init-hero__grid">
<div>
<p class="eyebrow">Initiatives</p>
<h1 class="display h1">${esc(i.name)}</h1>
<div class="rule" aria-hidden="true"></div>
<p class="lead">${esc(i.lede)}</p>
<p class="initiative__status">${esc(i.stage)}</p>
</div>
${mark ? `<img class="mark mark--s${Math.round((i.markScale || 1) * 100)}" src="${mark.url}" width="${mark.width}" height="${mark.height}" alt="">` : ''}
</div>
</section>
<section class="band band--bone" aria-labelledby="stands">
<div class="wrap">
<h2 class="display h2" id="stands">Where it stands</h2>
<p class="lead measure">${esc(i.statusSentence)} ${esc(i.about || '')}</p>
<div class="actions">${btn('/initiatives/', 'All initiatives', 'ghost')}</div>
</div>
</section>
`;
  },
}));

export default [index, ...pages];
