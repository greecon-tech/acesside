# Ace's Side introduction post

The Ace's Side logo in the middle, one paragraph under it.

- **Logo:** the Brand Book's own lockup (the Emblem beside the name), with the proportions of the approved logo export. There is no stacked version in the Brand Book, so none is used.
- **Paragraph:** only wording already public on the website. It does not repeat the name "Ace's Side": the logo carries it. The caption does name it, because a caption has no logo.
- **Versions:** Light (black on Bone), Night (Bone on Void), Primary (Stone Emblem and Bone text on Charcoal); 1080x1350 for LinkedIn and Instagram, 1080x1080 square. Six images, a caption and alt text in `out/`.

## Change the words
Edit `introduction.json`, then run `node tools/make-introduction-post.mjs`. The renderer stops and says what is wrong if the logo or paragraph is off-centre or inside the margins, the type is off-brand, the name is repeated in the paragraph, a banned word appears, or any text contains a term the founders keep confidential (`tools/guard.mjs`).

## Before posting
The caption links to `acesside.com`: post only once the site is live there. Say only what is true today; the paragraph describes what Ace's Side is, with no claim about work done, partners or results.
