# Initiative posts: one standard format

Every Ace's Side initiative gets the same social post. Only the words change; the layout never does.

## The format
Every initiative gets the same post. Only the words change; the layout never does.

**The square (1080x1080) is the default and the chosen design.** It is a poster card built for the Instagram profile grid, which shows every post as a centred 3:4 tile (from a square only the middle 810px, x 135 to 945, is seen there). A thin frame that is itself a 3:4 tile (760x1012) holds, all centred:
- the label **"Initiatives"** at the top;
- the initiative's **mark** as the focal point, drawn in **one flat ink colour** whatever its original colour (black on Light, Bone on Night, Stone on Primary), so every initiative looks like one family;
- its **name** in Michroma capitals (52px; a long name shrinks, then wraps);
- one line for its **aim**: "One aim: ...";
- its **stage** ("In development", "In progress") with a small square bullet;
- the **Ace's Side logo** at the foot.

Small type throughout (aim 30px, stage 26px). The longer description is not on the picture: it is in the caption and on the initiative's page. "Ace's Side" is never repeated in the text: the logo carries it. An initiative without a mark simply has no mark (the name leads).

Three Ace's Side colour versions (light, night, primary) with a caption and alt text in `out/<slug>/`. The **portrait (1080x1350, for LinkedIn)** is optional: `FORMATS=portrait,square node tools/make-initiative-posts.mjs`. It keeps the earlier layout (logos small in a top bar, then label, name, aim and description, left-aligned), not the card.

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

The renderer stops and says what is wrong if a post breaks the format (the frame not 3:4, anything off-centre or closer than 40px to the frame, type off-brand, a mark in the wrong colour, the name repeated in the text, any ink outside the part the profile grid shows) or if any text contains a term the founders keep confidential (`tools/guard.mjs`).

## Before posting
**Deploy first.** The caption links to `acesside.com/initiatives/<slug>`: do not post until the site is live at that address, or the link will not work.

Say only what is true today. The wording "is in development" and "uses technology to connect..." describes intent: be ready to say which resources and how, if asked. The posts make no environmental-performance claim; do not add one (the EU has banned generic ones in consumer marketing since 27 September 2026) without its evidence beside it.
