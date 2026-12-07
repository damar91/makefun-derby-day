// Derby Day's hand-in program (Node 22, standard library only). The game itself is the
// game/ folder beside this file: plain static files a desktop browser loads offline.
// This program copies game/ and screenshots/ to the output directory and writes
// dossier.json there with the vendored make.fun library, exactly as the grader expects:
// it runs twice and both runs must write the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses what the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(localRefusalHints(out));
  process.exitCode = 1;
}

/**
 * A short, local-only summary of the usual refusal causes (screenshot count and sizes,
 * game file count), so a maker running this by hand sees what to fix. The grader never
 * reads it: buildDossier's own verdict above is the one that counts.
 */
function localRefusalHints(dir: string): string {
  const lines: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    lines.push(`  screenshots/: ${shots.length} file(s) (the gate allows 3 to 4, each at most 262,144 bytes)`);
    for (const name of shots) {
      lines.push(`    ${name}: ${lstatSync(join(shotsDir, name)).size} bytes`);
    }
  } else {
    lines.push('  screenshots/: missing');
  }
  const gameDir = join(dir, 'game');
  if (existsSync(gameDir)) {
    let files = 0;
    let bytes = 0;
    const walk = (path: string): void => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        files += 1;
        if (entry.isDirectory()) walk(join(path, entry.name));
        else bytes += lstatSync(join(path, entry.name)).size;
      }
    };
    walk(gameDir);
    lines.push(`  game/: ${files} entries, ${bytes} bytes (the gate allows 993 entries, 50,331,648 bytes)`);
  } else {
    lines.push('  game/: missing');
  }
  return lines.join('\n');
}
