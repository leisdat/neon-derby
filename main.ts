// NEON DERBY hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots into the output directory and
// writes dossier.json there with the vendored make.fun dossier builder.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (err) {
  console.error(describeRefusals(outputDir, caps, err as Error));
  process.exitCode = 1;
}

// When the builder refuses, list every problem we can find ourselves so a
// local run explains the fix instead of naming only the first refusal.
function describeRefusals(dir: string, capsIn: DossierCaps, err: Error): string {
  const issues: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const walk = (base: string, rel: string) => {
    for (const entry of readdirSync(join(base, rel), { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) issues.push(`game/${path}: path too long`);
      const full = join(base, path);
      if (entry.isDirectory()) walk(base, path);
      else if (!entry.isFile()) issues.push(`game/${path}: not a plain file`);
      else if (path === 'index.html' && lstatSync(full).size > INDEX_HTML_MAX_BYTES) issues.push('game/index.html: over the size cap');
    }
  };
  try { walk(join(dir, 'game'), ''); } catch { issues.push('game/: missing'); }
  try {
    const shots = readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
    if (shots.length > Math.min(capsIn.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) issues.push(`screenshots/: ${shots.length} files, too many`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const full = join(dir, 'screenshots', name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) issues.push(`screenshots/${name}: bad name`);
      if (lstatSync(full).size > Math.min(capsIn.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)) issues.push(`screenshots/${name}: over 256 KiB`);
      const head = Buffer.alloc(8);
      const fd = openSync(full, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) issues.push(`screenshots/${name}: not PNG or JPEG`);
    }
  } catch { issues.push('screenshots/: missing'); }
  if (issues.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [`main.ts: no dossier.json written (${issues.length} problem(s)):`, ...issues.map((s) => `  ${s}`), `(builder stopped at: ${err.message})`].join('\n');
}
