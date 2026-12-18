import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const limits: DossierCaps = {
  game_max_bytes: 48 * 1024 * 1024,
  game_max_files: 993,
  game_path_max_bytes: 1000,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  text_max_bytes: 160 * 1024,
};

const root = fileURLToPath(new URL('.', import.meta.url));

function copyTree(source: string, target: string) {
  mkdirSync(target, { recursive: true, mode: 0o755 });
  for (const file of readdirSync(source, { withFileTypes: true })) {
    const from = join(source, file.name);
    const to = join(target, file.name);
    if (file.isDirectory()) copyTree(from, to);
    else if (file.isFile()) writeFileSync(to, readFileSync(from), { mode: 0o644 });
    else throw new Error('Expected a regular file or directory at ' + from);
  }
}

function packageDuel(destination: string) {
  const folders = ['game', 'screenshots'];
  const child = relative(root, destination);
  if (!child || (!isAbsolute(child) && folders.includes(child.split(sep)[0].toLowerCase()))) {
    throw new Error('Choose an output directory outside the source folders');
  }
  for (const folder of folders) {
    copyTree(join(root, folder), join(destination, folder));
  }
  const bytes = buildDossier(destination, limits);
  // The competition's limit is tighter than the shared library's default.
  if (bytes.length > 1_572_864) throw new RangeError('Dossier exceeds 1.5 MiB');
  writeFileSync(join(destination, 'dossier.json'), bytes);
}

const defaultOutput = root === '/bot/' ? '/output' : join(root, 'out');
packageDuel(resolve(process.env.MAKEFUN_OUTPUT_DIR || defaultOutput));
