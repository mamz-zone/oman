# SFX Director

A panel for Premiere Pro and After Effects that scans the timeline and places, treats and fades real sound effects and music. `README.md` says what it does; this file is what to know before changing it.

## Editions
One source, three builds (`scripts/hosts.mjs`): Premiere UXP (`dist`), After Effects Beta UXP (`dist-ae`), stable After Effects CEP (`dist-cep`). The build swaps `src/premiere/X` for `src/aftereffects/X`, or `src/cep/X` if it exists. Every module in `src/premiere` needs a counterpart in `src/aftereffects` with the names that are used.

## Rules
- Nothing synthesises sound. Every stage transforms a recorded or generated sound.
- `src/cep/host.jsx` is ES3 only. One call is one undo group.
- Texts live in `src/ui/i18n.js`, with the same keys in Arabic and English. `src/ui/i18n-ae.js` replaces what names Premiere, a sequence or a track. Every check needs `ck.<id>` in both.
- Placement must be exact to the frame. Count frames with the rate of the sequence being edited, never of another one.
- Edit `src/`, never the bundled `index.js`.
- UXP has no CSS transitions or keyframes: all movement goes through `src/ui/motion.js`. No work waits for a movement, and every movement clears its inline styles at the end. Premiere does not draw `transform` (measured in 27.0.1): use positions, sizes and opacity. Everything moves by one clock (`clock`), so read no other time there. What slides is known by a key (`startMove`, `travel`), because a click redraws the page and the movement goes on in the new element.
- A new long run needs its steps in `stepsOf` (`src/core/progress.js`), or its percentage stands still.
- Colours are those of the brand, listed at the top of `public/styles.css`. `node scripts/icons.mjs` draws the icons and the pictures in `public/brand`.

## Commands
```bash
npm install
node scripts/build.mjs --fetch   # downloads the hearing model once into .cache/
npm test                         # needs ffmpeg and openssl on the PATH
npm run pack                     # needs ZXPSIGN for the stable After Effects edition
```
`test/runtime.test.mjs` rebuilds `dist*` without the hearing model: build again before packing. The version is in `package.json`, `package-lock.json` (twice) and `public/manifest.json`. Only `release/*-light.*` is committed.
