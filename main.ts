// Tideledger — make.fun entrypoint.
//
// Run locally (Node 22+):
//   node main.ts
// copies game/ and screenshots/ next to this file into the output folder
// (process.env.MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json
// there with the official vendor buildDossier, using the bounty's exact caps.
// The run is deterministic: the same tree always produces byte-identical
// dossier.json, which the scorer re-derives and compares. Play-test with:
//   node serve.ts   ->  http://localhost:8080
// Logic tests: node tools/test.mjs
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here: string = dirname(fileURLToPath(import.meta.url));
const out: string = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

try {
  for (const name of ['game', 'screenshots']) {
    const src: string = join(here, name);
    if (!existsSync(src)) throw new Error(`missing ${name}/ next to main.ts — run from the repository root`);
    mkdirSync(join(out, name), { recursive: true });
    cpSync(src, join(out, name), { recursive: true });
  }
  // The scorer re-runs buildDossier with these exact caps and requires the
  // dossier.json bytes to match, so they are spelled out here verbatim.
  const dossier: string = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written to ${out} (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused${err.limit ? ` [${err.limit}]` : ''}: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
}
