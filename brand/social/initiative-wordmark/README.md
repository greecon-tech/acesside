# INITIATIVE: the word, and nothing else

A post that holds only the word INITIATIVE, in the lettering the founders supplied (`source.jpg`), in the middle of the picture. No logo, no label, no caption text on the image.

- **Versions:** Light (Void on Bone), Night (Bone on Void), Primary (Bone on Charcoal); 1080x1350 for LinkedIn and Instagram, 1080x1080 square. Six images and an alt text in `out/`.
- **How it is made:** the word is taken from the supplied image, cleaned to its own shape (`initiative-wordmark.png`, transparent) and drawn in one flat colour per version, so it is exact on every ground. It is 540px wide (half the picture) so it has air around it in a feed (at 872px, 81% of the width, it felt heavy); that is below its 946px source, so it stays sharp. The width is one setting, `WORD_WIDTH` in the tool: try `WORD_WIDTH=640 node tools/make-wordmark-post.mjs` for larger.
- **Regenerate:** `node tools/make-wordmark-post.mjs`. It stops if anything else is on the picture, if the word is off-centre, inside the 96px margin, enlarged past its source, or not in its version's single colour.

## Limits to know
- This lettering is **not** one of the Brand Book's two typefaces (Michroma and Inter). It is used here only as a picture of this one word. It is **not a font we have**: no other word can be set in it. For another word, send the font file (or its name) and the word can be made properly.
- Primary uses Bone, not Stone, for the word: it is text, and Bone reads much more clearly on Charcoal (Stone is the Brand Book's colour for the Emblem on Primary).
- **Caption:** `caption.txt` is the text that goes with the post (the picture itself holds only the word). Edit it there; the tool checks it (confidential terms, banned words, first line under 140 characters, at most 5 hashtags, a link) and copies it to `out/caption.txt`. It links to `acesside.com/initiatives`: post only once the site is live there.
