import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DOSSIER_MAX_BYTES } from "./vendor/makefun-game.ts";

const home = fileURLToPath(new URL(".", import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(output, { recursive: true });
for (const folder of ["game", "screenshots"]) {
  cpSync(join(home, folder), join(output, folder), { recursive: true });
}
const frames = readdirSync(join(output, "screenshots"));
if (frames.length !== 4) throw new Error("Four expedition frames required");
const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
if (Buffer.byteLength(dossier) > DOSSIER_MAX_BYTES) throw new Error("Dossier too large");
writeFileSync(join(output, "dossier.json"), dossier);
