// Monsoon Derby hand-in program: copies game/ and screenshots/ to the output
// directory and writes dossier.json with buildDossier. Node 22, stdlib only.
// Runs twice in the sandbox and must write the same bytes both times, so it
// copies files and writes the dossier deterministically, with no timestamps,
// no randomness and no network.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true, dereference: false });
}

function main(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(gameDir)) throw new Error('game/: no such directory in this repository');
  if (!existsSync(shotsDir)) throw new Error('screenshots/: no such directory in this repository');

  // Start from a clean output directory so a second run writes the same bytes.
  // Clear only the entries inside it, never the directory itself: the grader
  // mounts the output directory, so removing it fails.
  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir)) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }

  copyTree(gameDir, join(outDir, 'game'));
  copyTree(shotsDir, join(outDir, 'screenshots'));

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`monsoon-derby: wrote ${outDir}/dossier.json (${dossier.length} bytes)`);
}

main();
