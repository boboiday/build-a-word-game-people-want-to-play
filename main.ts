// Letter Avalanche's hand-in (Node 22, standard library only): the game is this directory's
// game/ folder, plain static files a desktop browser loads offline (game/index.html and its ES
// modules, no library and no network request), and the program hands it in. It clears /output's
// contents (the directory itself is a mount point the grader owns, so it is never removed),
// copies game/ and screenshots/ from beside this file into it, and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Play it locally by serving game/ with any static server, then opening index.html.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files, in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Empty a directory without removing the directory itself (the grader owns /output). */
function emptyDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) rmSync(join(dir, entry), { recursive: true, force: true });
}

emptyDir(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(handInSummary(out, dossier.length));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalLines(out, caps, err));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the hand-in, one line each, then buildDossier's own
 * words. It reads only directory listings and each screenshot's first 8 bytes, so it is safe
 * to run on a half-built hand-in while the real refusal is still being chased.
 */
function refusalLines(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // game/: the index page, the file count and the total bytes, walked the way buildDossier walks.
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack = [''];
  const list = (path: string): string[] => {
    try {
      return readdirSync(path, { withFileTypes: true }).map((e) => e.name);
    } catch {
      found.push(`dossier: ${path} cannot be read`);
      return [];
    }
  };
  const walk = (rel: string): void => {
    for (const name of list(rel === '' ? gameDir : join(gameDir, rel))) {
      const path = rel === '' ? name : `${rel}/${name}`;
      entries += 1;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
        found.push(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(caps.game_path_max_bytes)})`);
      }
      const full = join(gameDir, path);
      const stat = lstatSync(full);
      if (stat.isDirectory()) walk(path);
      else if (stat.isFile()) {
        bytes += stat.size;
        if (path === 'index.html') indexBytes = stat.size;
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  try {
    walk('');
  } catch {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  }
  if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files)})`);
  if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max ${n(caps.game_max_bytes)})`);
  if (indexBytes === -1) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);

  // screenshots/: its plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, 'screenshots');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > caps.screenshots.max) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(caps.screenshots.max)}): ${shots.join(', ')}`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > caps.screenshots.max_bytes) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(caps.screenshots.max_bytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

/**
 * What a good hand-in looks like, for the local run's log: how many game files went in and
 * how big the dossier came out. A run that prints this line handed in cleanly.
 */
function handInSummary(dir: string, dossierBytes: number): string {
  let files = 0;
  const stack = [join(dir, 'game')];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) stack.push(join(current, entry.name));
      else if (entry.isFile()) files += 1;
    }
  }
  return `main.ts: handed in ${files} game files, dossier.json ${dossierBytes.toLocaleString('en-US')} bytes`;
}
