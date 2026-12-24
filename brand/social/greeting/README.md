# Holiday greeting: Instagram Story

`out/happy-holidays-story-night.mp4`: 1080 x 1920 (9:16), 30 fps, 14 seconds, H.264 MP4 with its music. One Story card (Instagram allows 15 seconds per card). No year, so it stays usable.

## What happens
One continuous move in three scenes:
1. **The greeting.** HAPPY HOLIDAYS arrives letter by letter out of soft light, a wave of light passes over it, a Beacon rule draws, one plain line fades in: "Wishing you peace and good company."
2. **The alliance and its initiatives.** The Ace's Side Emblem appears in the centre with a ripple of light. Three fine lines reach out to the marks of Presence OS, Greecon and Genority, which bloom one by one, each in one ink colour (Bone on Night).
3. **The logo.** The initiatives draw back into the Emblem, which glides to its place; the name appears beside it, and the picture holds.

Behind it all: slow drifting points of light and a few small Beacon stars (the four-pointed star the Emblem itself carries), far under the Brand Book's 5% limit for the accent. Brand Book typography: Michroma capitals with +12% letter-spacing for display text, Inter Regular for the line. The name "Ace's Side" is not in the text: the logo carries it.

## The music
`music/happy-holidays-music.wav` is an **original piece composed and synthesised for this video** (`tools/make-greeting-music.mjs`): nothing sampled, nothing downloaded, so no licence or copyright from anyone else. A warm pad moves through D major 9, B minor 9, G major 7, A and home to D major, with a low root under each chord and soft glockenspiel bells in a long hall reverb. The bells fall on the video's own moments (letters arriving, the rule, the Emblem appearing, the three initiatives one by one, the glide, the name appearing). Levelled to about -16 LUFS (social media loudness), true peak under -1.5 dB, fading in and out. It is a synthesised piece, not a recorded orchestra. If the founders prefer a recorded track, add one from Instagram's own music library when posting (switch the video's sound off in the editor first), or replace the WAV with a licensed track of 14 seconds and re-render.

## Story safe zone
Instagram covers the top ~250px (profile and progress bar) and the bottom ~340px (reply bar). All information sits between y 250 and y 1580 and 96px from the sides. The drifting light is decoration and may pass anywhere. The renderer measures the safe zone on the real pixels of one held frame per scene, with the light switched off.

## Change it
- Words, which initiatives appear and where: `greeting.json`. The marks and names come from `src/initiatives.json`.
- Compose the music (once): `node tools/make-greeting-music.mjs`. Render: `node tools/make-greeting-video.mjs` (Night). Other approved versions: `V=light,night,primary node tools/make-greeting-video.mjs`.
- Timing: the `timeline` in `tools/make-greeting-video.mjs` (the music's bell times are in `tools/make-greeting-music.mjs`, `CUES`; keep them in step). The video is exactly reproducible: every frame is made by setting the template's clock, not by recording.

The render stops and says what is wrong if: anything leaves the safe zone, is off-centre or too close to its neighbour or to a connecting line; type is off-brand; a mark is not in one ink colour; two scenes overlap; the copy contains a confidential term, a banned word, "Timeless", a year or the name "Ace's Side"; or the finished file is not an Instagram-ready Story (H.264, yuv420p, 1080 x 1920, 30 fps, 15 seconds at most) or its music is off level.
