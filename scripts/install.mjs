#!/usr/bin/env node
/**
 * Image-to-3D Agent — Unified Cross-Platform All-in-One Package Installer & Dist Builder
 * Works on macOS, Windows (PowerShell / CMD), and Linux with Node.js 18+ ONLY (zero npm dependencies).
 *
 * Installs the COMPLETE self-contained package (engine + Manifold WASM + GPU runner + skill +
 * Claude/AGY/Cursor/Codex manifests + references + runnable examples + tests + docs) as ONE unit.
 *
 * Usage:
 *   npx --yes github:azurinki/image-to-3d-agent            # Install full package to ~/.agents & ~/.claude
 *   node scripts/install.mjs                               # Same (from cloned repo or unzipped package)
 *   node scripts/install.mjs --gpu                         # Also set up offline local GPU (Hunyuan3D-2mini)
 *   node scripts/install.mjs --target agy|claude|all       # Choose global skill target(s) (default: all)
 *   node scripts/install.mjs --dest <dir>                  # Install full package to <dir>/image-to-3d
 *   node scripts/install.mjs --cursor [workspace-dir]      # Also copy .cursor/rules/image-to-3d.mdc into workspace
 *   node scripts/install.mjs --pack-dist                   # Rebuild dist/image-to-3d.{zip,skill} full-package archives
 */

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, '..');

// Complete unified 1-package manifest (relative POSIX paths from PKG_ROOT)
export const UNIFIED_PACKAGE_PATHS = [
  'SKILL.md',
  'CLAUDE.md',
  'GEMINI.md',
  'AGENTS.md',
  'README.md',
  'INSTALL.md',
  'CHANGELOG.md',
  'LICENSE',
  'package.json',
  '.gitattributes',
  '.claude-plugin/plugin.json',
  '.cursor/rules/image-to-3d.mdc',
  'references',
  'scripts',
  'src',
  'examples',
  'docs/showcase',
  'test',
];

const SKIP_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'out', 'state.json', 'node_modules', '__pycache__']);

function collectPackageFiles(rootDir) {
  const files = [];

  function walkRel(relPosix) {
    const abs = join(rootDir, ...relPosix.split('/'));
    if (!existsSync(abs)) return;
    const st = statSync(abs);
    if (st.isFile()) {
      // Skip generated preview.png inside examples/ while keeping docs/showcase/*-preview.png
      if (relPosix.startsWith('examples/') && relPosix.endsWith('/preview.png')) return;
      files.push(relPosix);
      return;
    }
    if (st.isDirectory()) {
      const entries = readdirSync(abs).sort();
      for (const name of entries) {
        if (SKIP_NAMES.has(name)) continue;
        walkRel(`${relPosix}/${name}`);
      }
    }
  }

  for (const item of UNIFIED_PACKAGE_PATHS) {
    walkRel(item);
  }
  return files;
}

// Pure-Node CRC32 & PKZIP writer so `--pack-dist` works identically on Windows, macOS, and Linux
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipArchive(rootDir, prefix = 'image-to-3d') {
  const relFiles = collectPackageFiles(rootDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const rel of relFiles) {
    const abs = join(rootDir, ...rel.split('/'));
    const raw = readFileSync(abs);
    const compressed = deflateRawSync(raw, { level: 9 });
    const useStore = compressed.length >= raw.length;
    const data = useStore ? raw : compressed;
    const method = useStore ? 0 : 8;
    const crc = crc32(raw);
    const entryName = Buffer.from(`${prefix}/${rel}`, 'utf8');
    const isExec = rel.endsWith('.mjs') || rel.endsWith('.py');

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0);
    localHdr.writeUInt16LE(20, 4); // version needed 2.0
    localHdr.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHdr.writeUInt16LE(method, 8);
    localHdr.writeUInt16LE(0, 10); // mod time
    localHdr.writeUInt16LE(0x5921, 12); // fixed date for deterministic builds
    localHdr.writeUInt32LE(crc, 14);
    localHdr.writeUInt32LE(data.length, 18);
    localHdr.writeUInt32LE(raw.length, 22);
    localHdr.writeUInt16LE(entryName.length, 26);
    localHdr.writeUInt16LE(0, 28);

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0);
    centralHdr.writeUInt16LE((3 << 8) | 20, 4); // UNIX creator + 2.0
    centralHdr.writeUInt16LE(20, 6);
    centralHdr.writeUInt16LE(0x0800, 8);
    centralHdr.writeUInt16LE(method, 10);
    centralHdr.writeUInt16LE(0, 12);
    centralHdr.writeUInt16LE(0x5921, 14);
    centralHdr.writeUInt32LE(crc, 16);
    centralHdr.writeUInt32LE(data.length, 20);
    centralHdr.writeUInt32LE(raw.length, 24);
    centralHdr.writeUInt16LE(entryName.length, 28);
    centralHdr.writeUInt16LE(0, 30);
    centralHdr.writeUInt16LE(0, 32);
    centralHdr.writeUInt16LE(0, 34);
    centralHdr.writeUInt16LE(0, 36);
    centralHdr.writeUInt32LE(((isExec ? 0o100755 : 0o100644) << 16) >>> 0, 38);
    centralHdr.writeUInt32LE(offset, 42);

    localParts.push(localHdr, entryName, data);
    centralParts.push(centralHdr, entryName);
    offset += localHdr.length + entryName.length + data.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(relFiles.length, 8);
  eocd.writeUInt16LE(relFiles.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return { zipBuffer: Buffer.concat([...localParts, centralBuf, eocd]), fileCount: relFiles.length };
}

function copyUnifiedPackageTo(targetDir) {
  const relFiles = collectPackageFiles(PKG_ROOT);
  const resolvedSrc = resolve(PKG_ROOT);
  const resolvedDst = resolve(targetDir);
  if (resolvedSrc === resolvedDst) {
    return { targetDir: resolvedDst, copiedFiles: relFiles.length, skippedSelf: true };
  }

  mkdirSync(resolvedDst, { recursive: true });
  for (const rel of relFiles) {
    const srcFile = join(PKG_ROOT, ...rel.split('/'));
    const dstFile = join(resolvedDst, ...rel.split('/'));
    mkdirSync(dirname(dstFile), { recursive: true });
    copyFileSync(srcFile, dstFile);
    if (process.platform !== 'win32' && (rel.endsWith('.mjs') || rel.endsWith('.py'))) {
      try {
        chmodSync(dstFile, 0o755);
      } catch {
        // Ignore chmod errors on restricted filesystems
      }
    }
  }
  return { targetDir: resolvedDst, copiedFiles: relFiles.length, skippedSelf: false };
}

function printHelp() {
  console.log(`Image-to-3D Agent — Unified 1-Package Installer (macOS · Windows · Linux)

Usage:
  npx --yes github:azurinki/image-to-3d-agent [options]
  node scripts/install.mjs [options]

Options:
  --target <all|agy|claude>   Where to install global skill package (default: all)
                              • agy    -> ~/.agents/skills/image-to-3d (Antigravity, Codex, universal)
                              • claude -> ~/.claude/skills/image-to-3d (Claude Code)
                              • all    -> installs to BOTH ~/.agents/skills and ~/.claude/skills
  --dest <folder>             Install full package into <folder>/image-to-3d instead of home dirs
  --cursor [workspace-dir]    Also copy .cursor/rules/image-to-3d.mdc into <workspace-dir> (default: .)
  --gpu                       Also install offline local GPU 3D engine (Hunyuan3D-2mini in ~/.cache)
  --pack-dist                 Rebuild dist/image-to-3d.zip & dist/image-to-3d.skill full-package bundles
  --json                      Output machine-readable JSON result
  -h, --help                  Show this help
`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    printHelp();
    return;
  }

  let target = 'all';
  let customDest = '';
  let cursorWorkspace = '';
  let withGpu = false;
  let packDistOnly = false;
  let asJson = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--target') target = (args[++i] || 'all').toLowerCase();
    else if (a === '--dest') customDest = args[++i] || '';
    else if (a === '--cursor') {
      const next = args[i + 1];
      cursorWorkspace = next && !next.startsWith('--') ? args[++i] : process.cwd();
    } else if (a === '--gpu') withGpu = true;
    else if (a === '--pack-dist') packDistOnly = true;
    else if (a === '--json') asJson = true;
  }

  if (packDistOnly) {
    const distDir = join(PKG_ROOT, 'dist');
    mkdirSync(distDir, { recursive: true });
    const { zipBuffer, fileCount } = buildZipArchive(PKG_ROOT, 'image-to-3d');
    const zipPath = join(distDir, 'image-to-3d.zip');
    const skillPath = join(distDir, 'image-to-3d.skill');
    writeFileSync(zipPath, zipBuffer);
    writeFileSync(skillPath, zipBuffer);
    const out = {
      ok: true,
      action: 'pack-dist',
      fileCount,
      bytes: zipBuffer.length,
      zipPath,
      skillPath,
    };
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  const destinations = [];
  if (customDest) {
    const resolvedBase = resolve(customDest);
    destinations.push(
      resolvedBase.endsWith('image-to-3d') ? resolvedBase : join(resolvedBase, 'image-to-3d'),
    );
  } else {
    const home = homedir();
    if (target === 'all' || target === 'agy' || target === 'agents') {
      destinations.push(join(home, '.agents', 'skills', 'image-to-3d'));
    }
    if (target === 'all' || target === 'claude') {
      destinations.push(join(home, '.claude', 'skills', 'image-to-3d'));
    }
    if (destinations.length === 0) {
      throw new Error(`Invalid --target "${target}". Expected: all | agy | claude`);
    }
  }

  const installed = destinations.map((d) => copyUnifiedPackageTo(d));

  let cursorRuleInstalled = null;
  if (cursorWorkspace) {
    const srcRule = join(PKG_ROOT, '.cursor', 'rules', 'image-to-3d.mdc');
    const dstRule = join(resolve(cursorWorkspace), '.cursor', 'rules', 'image-to-3d.mdc');
    mkdirSync(dirname(dstRule), { recursive: true });
    copyFileSync(srcRule, dstRule);
    cursorRuleInstalled = dstRule;
  }

  // Run doctor check directly against the newly installed engine to guarantee 100% health
  const primaryInstallDir = installed[0].targetDir;
  const installedEngine = join(primaryInstallDir, 'scripts', 'cad-engine.mjs');
  const doctorRun = spawnSync(process.execPath, [installedEngine, 'doctor'], {
    cwd: primaryInstallDir,
    encoding: 'utf8',
    timeout: 20000,
  });
  if (doctorRun.status !== 0) {
    throw new Error(`Post-install doctor check failed:\n${doctorRun.stderr || doctorRun.stdout}`);
  }
  const doctor = JSON.parse(doctorRun.stdout.trim());

  let gpuSetupDone = false;
  if (withGpu) {
    const gpuRun = spawnSync(process.execPath, [installedEngine, 'setup-gpu'], {
      cwd: primaryInstallDir,
      stdio: asJson ? ['ignore', 'pipe', 'pipe'] : 'inherit',
      encoding: 'utf8',
    });
    if (gpuRun.status !== 0) {
      throw new Error(`GPU setup failed (exit ${gpuRun.status}): ${gpuRun.stderr || ''}`);
    }
    gpuSetupDone = true;
  }

  const summary = {
    ok: doctor.ok === true,
    package: 'image-to-3d',
    mode: 'full-unified-package',
    installed,
    cursorRuleInstalled,
    gpuSetupDone,
    doctor,
  };

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  console.log('\n✅ Image-to-3D Agent — Full Unified Package Installed & Verified!\n');
  for (const item of installed) {
    console.log(`  • Installed (${item.copiedFiles} files): ${item.targetDir}`);
  }
  if (cursorRuleInstalled) {
    console.log(`  • Cursor rule installed: ${cursorRuleInstalled}`);
  }
  console.log(`  • Node.js: ${doctor.node.version} | Manifold WASM: OK | Decoders: ${doctor.imageDecoders.join(', ')}`);
  console.log(
    `  • Local GPU (Track C): ${doctor.gpuVenv.installed || gpuSetupDone ? `READY (${doctor.gpuVenv.backend})` : 'Optional — run with --gpu anytime for offline 360° sculpting'}`,
  );
  console.log('\nNext Step:');
  console.log('  Open Claude Code, Antigravity (agy), Cursor, or Codex, attach any image, and type:');
  console.log('  /image-to-3d\n');
}

main();
