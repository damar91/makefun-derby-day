// Derby Day hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier, exactly as the gate rebuilds it.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-ignore - vendored kit library, copied unchanged from the kit.
import { buildDossier } from "./vendor/makefun-game.ts";

const rootDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const gameSrc = join(rootDir, "game");
const shotsSrc = join(rootDir, "screenshots");
const gameOut = join(outputDir, "game");
const shotsOut = join(outputDir, "screenshots");

mkdirSync(outputDir, { recursive: true });
if (existsSync(gameSrc)) cpSync(gameSrc, gameOut, { recursive: true });
if (existsSync(shotsSrc)) cpSync(shotsSrc, shotsOut, { recursive: true });

// The kit library's buildDossier takes the repository root (it reads game/
// and screenshots/ beneath it) plus the competition's caps; the dossier's
// source text is capped at 163,840 bytes per the competition rules.
async function makeDossier(): Promise<string | Uint8Array> {
  const result: unknown = await (buildDossier as Function)(rootDir, {
    text_max_bytes: 163840,
  });
  if (typeof result === "string" && result.length > 0) return result;
  if (result instanceof Uint8Array && result.length > 0) return result;
  throw new Error("buildDossier returned no dossier bytes");
}

const dossier = await makeDossier();
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`Derby Day handed in to ${outputDir}`);
