# Changelog

All notable changes to `image-to-3d-agent` are documented in this file.

## [3.1.1] - 2026-12-16

### Added
- **Unified All-in-One Package Installer (`scripts/install.mjs` & `npx --yes github:azurinki/image-to-3d-agent`):** Installs the complete self-contained package (`SKILL.md`, `CLAUDE.md`, `GEMINI.md`, `AGENTS.md`, `.claude-plugin`, `.cursor/rules`, `scripts/`, `references/`, `examples/`, `docs/showcase/`, `src/`, `test/`, `INSTALL.md`, `README.md`) into `~/.agents/skills/image-to-3d` and `~/.claude/skills/image-to-3d` as a single unit, with automatic post-install `doctor` verification and optional `--gpu` / `--cursor` flags.
- **Full-Package Portable Archives (`dist/image-to-3d.zip` & `dist/image-to-3d.skill`):** Upgraded via pure-Node deterministic PKZIP builder (`npm run pack-dist`) so offline zip/`.skill` installs ship the entire unified package rather than partial skill files.
- **Cross-Platform Installation Guide ([`INSTALL.md`](INSTALL.md)):** Step-by-step installation & verification instructions for macOS, Windows (PowerShell / CMD), and Linux.

### Fixed
- **Windows Node 20 `npm test` Runner:** Replaced shell-unexpanded `node --test test/*.test.mjs` glob in `package.json` with explicit `node --test test/cad-engine.test.mjs` so Windows `cmd.exe` runs cleanly on Node 20 and Node 22.
- **Windows CRLF Line-Ending Compatibility:** Added `.gitattributes` (`eol=lf`) and CRLF-tolerant frontmatter & retry-safe temp cleanup in `test/cad-engine.test.mjs` (`13/13` tests passing across Windows, macOS, and Ubuntu).
- **GitHub Actions CI Matrix Reliability (`.github/workflows/ci.yml`):** Added branch `concurrency` cancellation (preventing back-to-back pushes from saturating macOS arm64 runner queues) and upgraded to `actions/checkout@v7` and `actions/setup-node@v7` (eliminating Node 20 deprecation warnings).

## [3.1.0] - 2026-12-15

### Added
- **Visual Showcase Gallery & 3-Stage Pipeline Banner (`docs/showcase/`):** Added verified 4-view CAD sheets across all 3 tracks — `230 mm` Oni Hannya wearable mask (2D vector → 3/4 matte-clay studio sculpt → local GPU `Hunyuan3D-2mini` → Manifold hollow shell), `240 mm` Khmer Hanuman Khol 360° wearable helmet, pure-Node thin-shell curved Oni mask, `80 × 120 mm` 3-part AMS pillow packaging sachet, and `4`-part multi-color Schnauzer bust.
- **Runnable Out-of-the-Box Examples (`examples/`):** Shipped zero-install Track A (`examples/pillow-sachet-80x120/model.mjs`, `examples/schnauzer-bust/model.mjs`), Track B (`examples/oni-depth-mask/depth.png`), and Track C (`examples/oni-clay3d/clay_3d.jpg`) assets + [`examples/README.md`](examples/README.md) so a fresh `git clone` can test every track immediately.
- **Readable TypeScript Engine Source (`src/cad-engine.ts`):** Published the full unminified TypeScript source alongside the zero-install pre-bundled `scripts/cad-engine.mjs`.
- **Center-of-Mass Tripod `Z = 0` Display Balancing Protocol:** Documented front-to-back `rotX` pitch balancing + post-`flatBase` `.scaleToHeight()` verification in `references/image-recognition-and-realization.md` (and synced `dist/image-to-3d.{zip,skill}`) so flared helmets and masks stand level on `Z = 0` without backward tipping.
- **Expanded Automated Verification (`12/12` End-to-End Tests):** Added real execution tests for shipped Track A & Track B `examples/`, `src/cad-engine.ts`, `docs/showcase/`, and byte-level skill zip parity in `test/cad-engine.test.mjs`.

## [3.0.0] - 2026-11-26

### Added
- **3-Track 100% Local Architecture (Zero Signup, Zero Cloud APIs):**
  - **Track A (`init` + `build model.mjs`):** Bundled `Manifold-3D` WASM parametric CAD engine outputting watertight `.3mf` (multi-color AMS), `.stl`, `.obj`, `.scad`, optional analytic `.step` (`--cad`), 4-view `preview.png`, and resumable `state.json`.
  - **Track B (`sculpt --mode relief|mask`):** Pure-JS PNG decoder + 2.5D bas-relief/lithophane generator (`--invert`) and uniform thin-shell curved wearable front mask sculpting (`innerFollow` hollowing + connected-component `minHolePixels` ink-line protection + tucked strap slots).
  - **Track C (`setup-gpu` + `generate` + `finish`):** One-command isolated Python 3.11/PyTorch GPU setup (`Hunyuan3D-2mini` shape-only DiT on Apple Silicon MPS / NVIDIA CUDA / CPU with automatic quadric decimation) piped straight into Manifold-3D wearable hollowing and flat-base finishing — plus standalone `finish` for any local `.glb`/`.stl`/`.obj`.
- **Visual Recognition & Realization Brain (`references/image-recognition-and-realization.md`):** 4-pass visual inspection protocol, 7-question self-check, smart questioning rule, 2D-vector → 3/4-clay-render → local GPU bridge, and "No Bumped-Egg" visual QA gate.
- **Deterministic Verifier & Multi-Harness Packaging:** Zero-dependency `node --test` end-to-end suite (`npm test`), `doctor` health check (`npm run doctor`), GitHub Actions CI across Ubuntu/macOS/Windows, native manifests for Claude Code, Antigravity (AGY), Cursor, and Codex, and portable `dist/image-to-3d.{zip,skill}` bundles.
