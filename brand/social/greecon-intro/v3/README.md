# Greecon update: single post

A plain communication from Ace's Side, not a promotion: what the initiative is and what stage it is at. Text carries the post; both logos are small.
Three Ace's Side colour versions x two sizes = six PNG files.

**Typography (Brand Book):** display text (the label, the headline, the names) in Michroma, capitals, letter-spacing +12%; the message in Inter Regular; two typefaces only. `tools/make-greecon-post.mjs` fails if any of this drifts.

| Version | Notes |
| --- | --- |
| **light** (black on cream) | the default; the green Greecon G |
| **night** (white on black) | the green G reads at 4.6:1 on black |
| **primary** (stone on charcoal) | the Brand Book's primary look; the G is **Stone**, not green (green on charcoal is only 2.2:1) |

| Size | Where |
| --- | --- |
| `1080x1350` (4:5 portrait) | LinkedIn and Instagram feeds |
| `1080x1080` (square) | anywhere a 1:1 image is needed |

## Caption
`caption.txt`. The first sentence is the whole message (51 characters), so nothing is lost before LinkedIn's "see more". Three hashtags; delete them if you want it purely as a message.

## Alt text (paste into the platform's alt-text field)
Update from Ace's Side. Ace's Side is working on Greecon. Greecon is an initiative with one aim: that the world manages its natural resources. It is in development. It uses technology to connect the operations behind energy, water, agriculture and other natural resources in one place. The Greecon G mark.

## Before posting
The post makes no environmental-performance claim and says only what Greecon is for and what stage it is at.
"Uses technology to connect the operations behind energy, water, agriculture and other natural resources in one place" describes the design: be ready to say which resources and how, if asked.

Regenerate with `node tools/make-greecon-post.mjs`.
