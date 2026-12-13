// INKMAP MAZE — Reveal 100% of the Map · 16 Mazes · Ink Trails · Timed Exit Runs
// A top-down parchment maze game: every step inks the map, the exit beacon is always
// marked, and each of the 16 mazes is a timed, counted run against par. This program
// hands the static game/ folder in: it copies game/ and screenshots/ beside this file
// to /output and writes /output/dossier.json with the vendored make.fun library.
// Serve locally with any static server over game/; outside the grader container set
// MAKEFUN_OUTPUT_DIR to stand in for /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
}));
console.log('INKMAP MAZE dossier written to', join(out, 'dossier.json'));
