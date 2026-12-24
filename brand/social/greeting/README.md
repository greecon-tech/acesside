# Holiday greeting: Instagram Story

`out/happy-holidays-2027-story-night.mp4`: 1080 x 1920 (9:16), 30 fps, 12.5 seconds, H.264 MP4 with a silent audio track. One Story card (Instagram allows 15 seconds per card).

## What it shows
Three scenes, one after another, never on screen together:
1. **The greeting.** HAPPY HOLIDAYS, a short Beacon rule, the year, one plain line: "Wishing you peace and good company."
2. **The initiatives.** The mark and name of Presence OS, Greecon and Genority, one by one, each mark in one ink colour (Bone on Night), the same family as the initiative posts.
3. **The Ace's Side logo** (the Brand Book's own lockup), held to the end.

Brand Book typography: Michroma capitals with +12% letter-spacing for display text, Inter Regular for the line. Beacon is only the small rule (0.02% of the picture). The name "Ace's Side" is not in the text: the logo carries it. No music (it would need a licence); add one from Instagram's own library when posting if wanted.

## Story safe zone
Instagram covers the top ~250px (profile and progress bar) and the bottom ~340px (reply bar). Everything sits between y 250 and y 1580 and 96px from the sides. The renderer measures this on the real pixels of one held frame per scene.

## Change it
- The year, the greeting, the line, the label and which initiatives appear: `greeting.json`. The marks and names come from `src/initiatives.json`.
- Re-render: `node tools/make-greeting-video.mjs` (Night). Other colour versions: `V=light,night,primary node tools/make-greeting-video.mjs`.
- Timing: the `timeline` in `tools/make-greeting-video.mjs`. The video is exactly reproducible: every frame is made by setting the template's clock, not by recording.

The render stops and says what is wrong if: anything leaves the safe zone, is off-centre or too close to its neighbour; type is off-brand; a mark is not in one ink colour; two scenes overlap; the copy contains a confidential term, a banned word, "Timeless" or the name "Ace's Side"; or the finished file is not an Instagram-ready Story (H.264, yuv420p, 1080 x 1920, 30 fps, 15 seconds at most).
