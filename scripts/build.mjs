import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const isWatch = process.argv.includes('--watch');
const isRelease = process.argv.includes('--release');

function copyStaticFiles() {
  mkdirSync(distDir, { recursive: true });
  cpSync(resolve(rootDir, 'manifest.json'), resolve(distDir, 'manifest.json'));
  cpSync(resolve(rootDir, 'src/options/options.html'), resolve(distDir, 'options.html'));
  cpSync(resolve(rootDir, 'src/options/options.css'), resolve(distDir, 'options.css'));
  cpSync(resolve(rootDir, 'src/offscreen/offscreen.html'), resolve(distDir, 'offscreen.html'));
  cpSync(resolve(rootDir, 'assets/icons'), resolve(distDir, 'icons'), { recursive: true });
}

const commonOptions = {
  bundle: true,
  sourcemap: !isRelease,
  target: ['chrome120'],
  logLevel: 'info',
};

const targets = [
  {
    ...commonOptions,
    entryPoints: [resolve(rootDir, 'src/background/index.ts')],
    outfile: resolve(distDir, 'background.js'),
    format: 'esm',
  },
  {
    ...commonOptions,
    entryPoints: [resolve(rootDir, 'src/content/index.ts')],
    outfile: resolve(distDir, 'content.js'),
    format: 'iife',
  },
  {
    ...commonOptions,
    entryPoints: [resolve(rootDir, 'src/options/options.ts')],
    outfile: resolve(distDir, 'options.js'),
    format: 'esm',
  },
  {
    ...commonOptions,
    entryPoints: [resolve(rootDir, 'src/offscreen/offscreen.ts')],
    outfile: resolve(distDir, 'offscreen.js'),
    format: 'esm',
  },
];

rmSync(distDir, { recursive: true, force: true });
copyStaticFiles();

if (isWatch) {
  const contexts = await Promise.all(targets.map((cfg) => esbuild.context(cfg)));
  await Promise.all(contexts.map((ctx) => ctx.watch()));
  console.log('[hush-surf] Watching for changes...');
} else {
  await Promise.all(targets.map((cfg) => esbuild.build(cfg)));
  console.log('[hush-surf] Build complete -> dist/');
}
