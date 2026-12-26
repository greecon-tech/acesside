# Handover: the Ace's Side website

Version 4, 25 November 2026. Nine pages, no JavaScript, no cookies, no third-party requests, no forms.

## What this version is

Everything from the first version **except the Doctrine page**, plus the changes the founders asked for since:

| Asked for | Done |
| --- | --- |
| Do not publish the Doctrine | No `/doctrine/` page, no link to it, and the word "Doctrine" appears nowhere on the site (the checker enforces it). `/doctrine` redirects to the home page. |
| Black-and-white version as the main look | Night version, Bone on Void. Bone bands for rhythm. Beacon amber is the only signal. |
| Better mobile | Mobile-first; a Menu button on phones (a native disclosure, no JavaScript), thumb-sized tap targets, safe-area padding, the promise on the first screen. |
| A little new content, inspired by the Brand Book's source of inspiration | The closing "Answer the call". ("One cause. Many strengths." was replaced on 26 Dec 2026 by the founders' own line, see "The identity" below.) |
| No way to contact the alliance; it reaches out | No forms, no contact page, no contact button, no `hello@` or `security@`, no `security.txt`. |

The founders' corrections to my earlier work: version 2 removed far more than the Doctrine page (Divisions, the Call, Membership, Accountability and most of the home page). Version 4 restores all of that.

## The pages

| Page | Address | Notes |
| --- | --- | --- |
| Home | `/` | Promise, "The Initiative" descriptor, "Independent minds. Collective purpose." with the definition, Presence, six divisions, the Call, eight Lines, "Answer the call" |
| Divisions | `/divisions/` | The six divisions in detail |
| The Call | `/call/` | The six steps. **No form**: it says the site has no form for signals, and that Ace's Side reaches out |
| Membership | `/membership/` | "The right people" with the five core principles, five stages with rank marks, four duties, call signs, the Oath. **No application form**: membership begins with an invitation |
| Accountability | `/accountability/` | Ten Articles, eight Lines, governance, what can never change, reports |
| Legal notice, Privacy, Accessibility | `/legal/` `/privacy/` `/accessibility/` | |
| Not found | `/404.html` | |

Short links: `/oath`, `/join`, `/signal`, `/privacy-policy`, `/terms`.

## What is public from the Doctrine, and what is not

"The Doctrine" as a document is not published. But the restored pages carry much of its substance, so the founders should know exactly where the line is:

| Public (on the site) | Not public |
| --- | --- |
| The Presence principle and its five parts | The Preface and the Seed |
| The six divisions, their areas and work | The restart protocol ("If Ace's Side is ever lost") |
| The Call: the six steps | The Legacy, and "To whoever finds this" |
| The Ten Articles and the eight Lines | The Doctrine's "Open decisions for the founders" |
| Membership stages, duties, call signs, the Oath | The version log and approval status |
| Governance, and the rules for amending | Any reference to the Doctrine by name |

If the founders also want any of the public column private, it is a one-file edit (`src/content.mjs` and the page that uses it). Ask me.

## Where the wording was changed

Each is one line in `src/content.mjs`:

| Source says | Site says | Why |
| --- | --- | --- |
| Ward: "secure digital and **SCADA** systems, **defense against** harmful autonomous systems" | "secure digital and control systems, and **safeguards against** harmful autonomous systems" | Brand Book legal flag on implying security powers |
| Assess: "Within **[response time]**" | "Within **a set response time**" | Not decided yet |
| Membership: "Applies or is nominated by a member" | Stage text kept; the page adds "there is no application form on this website" | No way to contact the alliance |
| Accountability: "The Doctrine can change…" | "The rules can change…" | The Doctrine is not mentioned |

## The new copy, and the inspiration

**The founders' quote:** “A team of people, standing together in service of humanity.” It is set as a pull quote on the home page, under the definition of Ace’s Side, with no attribution (`quote` in `src/content.mjs`). It did not come from the Brand Book or the Doctrine PDFs, so the founders supplied it directly.

**Purpose, in public words:** "Building Presence is why Ace's Side exists." It opens the Presence section on the home page, whose label is now "Why we exist". Stated this way it is the founders' purpose in the coded form they use publicly.

**Initiatives.** Each initiative is one entry in **`src/initiatives.json`**, the single source for the website and the social posts. It shows on the home page ("Our initiatives"), on the list at **`/initiatives/`** (the menu's first link), and, if it has an `aim`, on **its own page under it: `acesside.com/initiatives/greecon`**. Three exist today:

| Initiative | Page | Social post |
| --- | --- | --- |
| **Presence OS** (main, "In progress") | `acesside.com/initiatives/presence-os` | yes, in the standard format (mark: a plain ring) |
| **Greecon** ("In development") | `acesside.com/initiatives/greecon` | yes, in the standard format |
| **Genority** ("In progress") | `acesside.com/initiatives/genority` | yes, in the standard format (mark: the supplied emblem, one ink colour) |

**Why `/initiatives/greecon`.** The founders chose this over the shorter `/greecon`. It groups every initiative under one section, and because they all live under `/initiatives/`, a new slug can never collide with another page (legal, contact and so on). The build still refuses a slug that is duplicated or not a clean web address. Nothing is published at `/greecon`; no link to it has ever been shared.

**The introduction post.** `brand/social/introduction/` holds an Ace's Side introduction post (logo in the middle, one paragraph, same three colour versions and two sizes). Words in `introduction.json`, rendered by `node tools/make-introduction-post.mjs`; guide in its README.

**The INITIATIVE post.** `brand/social/initiative-wordmark/` holds a post with only the word INITIATIVE in the lettering the founders supplied (a picture of the word, not a font; not one of the Brand Book's two typefaces), three colour versions, two sizes. `node tools/make-wordmark-post.mjs`; limits in its README.

**Holiday greeting Story.** `brand/social/greeting/`, made by `tools/make-greeting-video.mjs`: a 14 second 1080x1920 MP4 for Instagram Stories, no year. The greeting arrives letter by letter, then the Ace's Side Emblem appears and reaches out to the marks of Presence OS, Greecon and Genority, then the initiatives draw back into the Emblem, which glides into the logo. Inside the Story safe zone, with drifting light behind. The music is an original piece composed and synthesised for it (`tools/make-greeting-music.mjs`, `brand/social/greeting/music/`), so it carries no licence from anyone else; it is synthesised, not recorded, and the founders may swap in a track from Instagram's library. Words and positions are in `greeting.json`. Guide: `brand/social/greeting/README.md`.

**Square posts and the Instagram profile grid.** The grid shows each post as a centred 3:4 tile, so only the middle 810px of a 1080 square is visible there. The initiative post is a framed poster card, chosen by the founders from three options ("B"): the frame is itself a 3:4 tile, with the mark as focal point, then name, one aim line, stage and the Ace's Side logo, all centred, small type. The introduction and INITIATIVE squares were also measured on their pixels and sit inside the grid. The initiative tool makes the square by default; the portrait (earlier layout) is `FORMATS=portrait,square`.

**To add one:** add an object to `src/initiatives.json`, run `node tools/make-initiative-posts.mjs` (makes the posts, caption, alt text and the web-sized mark), then `node build.mjs`. See `brand/social/initiatives/README.md`. Greecon's page deliberately says no more than its aim, its stage and what it uses. Genority's page is the same kind: its aim is taken from the founders' tagline ("A purposeful beginning. An enduring legacy.") and it names only its three pillars (Organization, Agency, Academy). The emblem's meaning text and the "From seed to legacy" philosophy the founders supplied are not published anywhere; they are brand material, and the founders' own note says the symbolism is Genority's and must not be presented as an ancient symbol. Its mark is `marks/genority.png`, cut from the supplied image (`marks/genority-source.png`) and redrawn in one ink colour, so the original orange is never used. Presence OS's page is built only from wording already public on the site ("Building Presence is why Ace’s Side exists", "full awareness, responsibility and empowerment, held at the same time", "the ground everything else stands on", "first in ourselves, then wherever we are called"): no new claim and nothing about what it technically is, so it stays coded. Its mark is a plain unfilled ring, nothing in the middle (`marks/presence-os.png`), black or white like every other mark. If the founders want more said about it, that is a decision for them; edit `aim` and `about` in `src/initiatives.json`. The word "initiative" is used freely on the site. The Brand Book's INITIATIVE descriptor under the logo is still not in the lockup; say the word and I will add it.

**What "Presence OS" tells the public.** Until now the site called Presence only a principle. The name "Presence OS" tells readers it is also something being built, in the sense of a base layer. That is the founders' choice. The private name stays out of the site, the code, the documents and the commit messages (next section).

The rest of the new copy:

"Hard problems are not solved by one person, one nation or one skill. They are met by people who are each excellent at something different, and who share one cause." and the closing "There is no form to fill in and no address to write to. When there is a place for you, or a need we can meet together, we reach out."

The Brand Book says Ace's Side takes three things from its source of inspiration: *a team of distinct specialists, one shared cause, and the readiness to answer a call*. The new copy is built on those three. **The source is never named on the site, and none of its words, phrases or imagery are used.** The Brand Book is explicit that this is private inspiration and that its owner holds trademarks on those names and phrases. The checker fails the build if the name, "assemble", "heroes", "superpowers", "mightiest" or similar words appear.

## The identity (26 Dec 2026)

The founders set out this identity: **ACE'S SIDE, THE INITIATIVE.** The line **"Independent minds. Collective purpose."** The definition: *a compact international alliance bringing together exceptional individuals to develop and execute meaningful projects through collaboration, discipline and responsibility.* Five core principles: **Excellence, Discretion, Responsibility, Intellectual independence, Collective action.** And one principle about people: *Ace's Side does not depend on a large team. It depends on having the right people.* All of it is in `identity` in `src/content.mjs`, and the verifier checks that it stays.

**What changed on the site.** Home: the small line above the promise reads "Ace's Side · The Initiative"; "Who we are" now carries the line as its heading and the definition as its first paragraph (it replaces "One cause. Many strengths.", which was my own wording, not the founders'). Membership: a new first section, "The right people", with the line about people and the five core principles.

**What I did not change, on purpose.** It all stands: the promise "When the world needs us, we are here", the description in the hero, the page title and the social-card text (all built on Presence and on answering the world's need), the six divisions, the Call, the Oath, the Articles and the Lines. The new identity sits beside them; none of the Brand Book's or the founding text's wording was removed. The logo is untouched: no descriptor was added under the approved Emblem and name.

**Not published.** The identity text came with a recommendation that named organisations and films as inspiration. That is internal direction and is not on the site or in this repository, and the verifier now also refuses two of those names in public copy. The one idea kept from it is the principle about people, above.

**Questions for the founders.**
1. Should the new definition **replace** the hero description and the page title (so the site opens with "a compact international alliance" and not "a leadership alliance that answers when the world needs it, … through Presence")? I left both, because they carry Presence and the Call.
2. Should "THE INITIATIVE" be added **under the logo** in the Emblem lockup? That changes the approved logo files and the brand exports.
3. "Exceptional individuals" is the founders' wording and is used as written. The Brand Book's voice rule is "show, don't boast"; confirm the word.
4. "Discretion" as a published principle sits beside the yearly public report on missions, funding and mistakes (Accountability). I read them as compatible (discretion about people and operations, openness about results). Confirm.
5. The introduction social post still carries the older line ("A leadership alliance that answers when the world needs it…"), which matches the site's hero. Say the word and I will make a version with the new definition.

## No way to contact the alliance

**Enforced by the checker.** `tools/verify.mjs` fails if any page contains a form, input, phone or messaging link, a link to a contact page, or an email link outside the Privacy Notice. Proven by injecting each of those into a built page.

**The one exception: `privacy@acesside.com`, on the Privacy Notice only.** Data-protection law lets people exercise rights over their data (the host logs IP addresses) and requires the controller to say how. The page says the address is for data-protection requests only. The Legal and Accessibility pages point to the Privacy Notice instead of repeating it. See `docs/LEGAL.md` section 2: some countries also require a way to contact the site's operator.

## A term kept out of public material

The founders keep at least one term private and share it only in coded form. It is **not written anywhere in this repository**: not in the site, the content files, the documents, the code or the commit messages.

- `tools/guard.mjs` holds salted hashes of the protected terms, not the terms. Text is split into words and every run of one to three words is hashed. The public name "Presence OS" is allowed; the private name and its spellings (hyphenated, joined, possessive, oddly spaced, or spelled out in full) are blocked.
- **`build.mjs` refuses to build** if any page contains one (so Netlify never deploys it), and leaves no half-built `public/` behind. The error names the page, never the term.
- `tools/verify.mjs` also scans the served files, the content files, the documents and `README.md`.
- **To protect another term** without writing it down: `node tools/hash-term.mjs "the term"`, then paste the printed hash into `SECRET_HASHES` in `tools/guard.mjs`.
- **Limit:** a hash hides a term from anyone reading the repository, but a short, guessable phrase can be recovered by guessing and hashing it. This stops accidents and casual reading, not a determined attacker. Keep the repository private.

## Brand and design

- **Main look: Night, Bone on Void.** Beacon amber appears as the rule under headlines and as the single star above "Answer the call".
- **One extension to flag:** on the Bone bands the ink is Void, not Charcoal. Not one of the Brand Book's three listed pairings, but it uses only palette colors. One value in `src/css/main.css` changes it.
- Favicon, app icons and the share card are the Night version. `brand/` keeps the verified Emblem master and all masters.
- Enforced by the checker: name spelling, banned words, at most two typefaces per page (Michroma and Inter), one Beacon star, contrast.
- **Two Brand Book findings:** (1) Appendix A's Emblem code cannot be copied out of the PDF intact; its line wrapping drops nine spaces. The verified master is `brand/aces-side-emblem.svg`. (2) The display typeface in both PDFs is Michroma, free for commercial use.

## Mobile

Checked at six widths (320 to 430 px, touch, 2x): no sideways scroll, tap targets at least 44 px, pinch zoom allowed, safe-area padding, and the Emblem, promise and description on the first screen of common small phones. The navigation is a closed Menu button on phones and an inline row from 1120 px up (five links need that room); tested by tap, by keyboard, on desktop and at tablet widths.

## Engineering

- **Stack:** plain HTML and CSS from one dependency-free Node script (`build.mjs`). No framework, no runtime JavaScript.
- **Files:** `src/content.mjs` (the alliance's words) · `src/pages/*.mjs` (one file per page) · `src/layout.mjs` · `src/css/main.css` · `brand/` · `tools/` · `public/` (built, committed so it can be dragged into Netlify).
- **Commands:** `node build.mjs`; `npm start` (preview with the production headers); `npm run verify` (needs `npm install` and `npx playwright install chromium` once).
- **Verifier (about 1,100 checks):** the real Content-Security-Policy with no violations; no request leaves the site; no console errors; axe-core WCAG 2.2 A/AA on every page at desktop and phone width; six phone widths and six tablet/laptop widths (including that nothing in the header wraps); the first screen; the menu; links and anchors; the name, banned-word, typeface and Beacon-star rules; the no-Doctrine rule; the no-contact rule.
- **Security:** strict CSP, `frame-ancestors 'none'`, HSTS, `nosniff`, referrer and permissions policies. Headers also ship in `public/_headers`, so dragging `public/` into Netlify is as protected as a Git deploy.
- **Tested in Chromium only.** Not run in Safari or Firefox or on real phones. Worth a manual pass, especially an iPhone.

## Operations and legal

Hosting, DNS, the one mailbox and the soft-launch switch are in **`docs/DEPLOY.md`**. The legal checklist, including the contact-details question and the division-name clearance, is **`docs/LEGAL.md`**.

## Decisions I need from the founders

1. Go live now, or deploy with `SITE_INDEXING=off` until the Protect checklist is done? (The division names are public again, and they still need clearance.)
2. Who owns `privacy@acesside.com`, and is a data-protection address the right single exception?
3. Is the public/not-public split above right? In particular, the Oath, the Lines and the Articles are public.
4. Void ink on Bone bands (current), or Charcoal?
5. Should the git history be cleaned of anything the founders decide is private?
