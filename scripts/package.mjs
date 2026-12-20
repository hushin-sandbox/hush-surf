import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const releaseDir = resolve(rootDir, 'release');

const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(resolve(rootDir, 'manifest.json'), 'utf8'));

if (pkg.version !== manifest.version) {
  throw new Error(
    `Version mismatch: package.json (${pkg.version}) !== manifest.json (${manifest.version})`,
  );
}

// 1. Clean release build (no .js.map files, unminified for auditability)
execFileSync(process.execPath, [resolve(rootDir, 'scripts/build.mjs'), '--release'], {
  cwd: rootDir,
  stdio: 'inherit',
});

// 2. Package dist/ into POSIX-path ZIP (Chrome Web Store compatible)
mkdirSync(releaseDir, { recursive: true });
const zipName = `${pkg.name}-v${manifest.version}.zip`;
const zipPath = resolve(releaseDir, zipName);
rmSync(zipPath, { force: true });

const pyZip = `
import os, zipfile

dist_dir = ${JSON.stringify(distDir)}
zip_path = ${JSON.stringify(zipPath)}

entries = []
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(dist_dir):
        dirs.sort()
        files.sort()
        for fname in files:
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, dist_dir).replace(os.sep, "/")
            zf.write(full, rel)
            entries.append((rel, os.path.getsize(full)))

for rel, sz in entries:
    print(f"  + {rel} ({sz:,} bytes)")
`;

console.log(`[hush-surf] Creating ${zipPath}`);
execFileSync('python', ['-c', pyZip], { stdio: 'inherit' });

const zipSize = statSync(zipPath).size;
console.log(`[hush-surf] Release package ready: release/${zipName} (${zipSize.toLocaleString()} bytes)`);
