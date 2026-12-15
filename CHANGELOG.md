# Changelog

All notable changes to `image-to-3d-agent` are documented in this file.

## [3.1.0] - 2026-12-15

### Added
- **Visual Showcase Gallery & 3-Stage Pipeline Banner (`docs/showcase/`):** Added verified 4-view CAD sheets across all 3 tracks — `150 mm` Samurai Kabuto Skull Display Mask (2D vector → 3/4 matte-clay studio sculpt → local GPU `Hunyuan3D-2mini` @ Octree 384 → tripod `Z = 0` Manifold CAD finish), `240 mm` Khmer Hanuman Khol 360° wearable helmet, `230 mm` Oni Hannya wearable mask, pure-Node thin-shell curved Oni mask, `80 × 120 mm` 3-part AMS pillow packaging sachet, and `4`-part multi-color Schnauzer bust.
- **Runnable Out-of-the-Box Examples (`examples/`):** Shipped zero-install Track A (`examples/pillow-sachet-80x120/model.mjs`, `examples/schnauzer-bust/model.mjs`), Track B (`examples/oni-depth-mask/depth.png`), and Track C (`examples/samurai-kabuto-clay/clay_3d.jpg`) assets + [`examples/README.md`](examples/README.md) so a fresh `git clone` can test every track immediately.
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
