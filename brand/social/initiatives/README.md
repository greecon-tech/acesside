# Initiative posts: one standard format

Every Ace's Side initiative gets the same social post. Only the words change; the layout never does.

## The format
- **Top bar:** the Ace's Side logo (left) and the initiative's mark (right), both small. The mark is **always one flat ink colour** whatever colour the original is: black on Light, Bone on Night, Stone on Primary. One family, not a mix.
- **Label:** always "Initiatives".
- **Headline:** the initiative's name, in Michroma capitals.
- **Then:** "An initiative with one aim: ...", followed by the stage and what it uses.
- The words "Ace's Side" are not repeated in the text: the logo carries them.
- **Typography (Brand Book):** display text in Michroma, capitals, +12% letter-spacing; message in Inter Regular; two typefaces only. 96px margin; nothing under 26px.

Three Ace's Side colour versions (light, night, primary), plus a caption and alt text, in `out/<slug>/`.

**Sizes.** The default is the **square (1080x1080), built for the Instagram profile grid**. The grid shows every post as a centred 3:4 tile, so from a square only the middle 810px (x 135 to 945) is seen there. The square therefore keeps everything in one 700px column (x 190 to 890), with small type (name 64px, text 30 to 34px), the block in the middle of the picture. The renderer measures the real pixels and fails if any ink reaches outside x 150 to 929. For the 1080x1350 portrait (LinkedIn, or the Instagram feed when the grid does not matter) run `FORMATS=portrait,square node tools/make-initiative-posts.mjs`; the portrait keeps the larger type.

## Adding an initiative
The data is shared with the website: **`src/initiatives.json`** (not in this folder).
1. Put its mark (any colour PNG, optional) in `marks/`.
2. Add one entry to `src/initiatives.json`:
   ```json
   { "slug": "example", "name": "Example", "stage": "In development", "aim": "that ...",
     "about": "It uses ...", "mark": "example.png", "hashtags": ["example", "acesside"] }
   ```
   `markScale` (optional, 0.6 to 1) evens out visual weight when a mark is much heavier than the others, e.g. 0.75 for a large solid shape; `aim` finishes "An initiative with one aim: ..."; the stage becomes "It is in development."; leave `mark` out for an initiative without a logo. An entry with only a `summary` (no `aim`) is listed on the website but has no page or post.
3. Run `node tools/make-initiative-posts.mjs` (or `... example` for one). It makes the posts, caption (with the link `acesside.com/initiatives/example`), alt text, and a web-sized copy of the mark in `src/assets/marks/`. Then `node build.mjs` publishes the page at `acesside.com/initiatives/example`.

The renderer stops and says what is wrong if a post breaks the format (margins, overlaps, type, a mark in the wrong colour, the name repeated in the text) or if any text contains a term the founders keep confidential (`tools/guard.mjs`).

## Before posting
**Deploy first.** The caption links to `acesside.com/initiatives/<slug>`: do not post until the site is live at that address, or the link will not work.

Say only what is true today. The wording "is in development" and "uses technology to connect..." describes intent: be ready to say which resources and how, if asked. The posts make no environmental-performance claim; do not add one (the EU has banned generic ones in consumer marketing since 27 September 2026) without its evidence beside it.
