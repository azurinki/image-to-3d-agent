# Image to 3D Agent

[![CI](https://github.com/azurinki/image-to-3d-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/azurinki/image-to-3d-agent/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/version-3.1.1-0f172a.svg)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Zero Signup](https://img.shields.io/badge/Signup%20%2F%20Cloud%20API-Zero-black)](#three-100-local-tracks)

Turn any reference image into **watertight, slicer-ready 3D models and editable parametric code** — **100% locally offline inside Claude Code, Antigravity (`agy`), Cursor, or Codex**, with **zero signups, zero cloud 3D API keys, zero `npm install`, and zero external 3D apps**.

![2D Vector to 3/4 Matte-Clay to Watertight 230mm 3D CAD Pipeline](docs/showcase/oni-clay3d-pipeline.jpg)

- **Zero signup & `$0` forever:** No Hugging Face token, no cloud API billing, no rate limits, no browser hopping.
- **Zero-install core (`Node.js 18+` only):** `0` `npm install`, `0` Blender, `0` OpenSCAD. Ships with bundled **Manifold-3D WASM** (`scripts/manifold.wasm`) + full readable TypeScript source ([`src/cad-engine.ts`](src/cad-engine.ts)).
- **Optional Local GPU Track (`setup-gpu`):** One-command isolated setup unlocks **100% offline `Hunyuan3D-2mini`** on Apple Silicon Metal (`mps`) or NVIDIA (`cuda`) for true 360° volumetric organic 3D (real inward cavities, overhangs, tusks, horns, and full-round helmets) — piped straight into Manifold-3D hollowing, tripod `Z = 0` balancing, and slicer export.
- **Visual Recognition, Smart Questioning & Self-Critique Loop:** Ships with [`references/image-recognition-and-realization.md`](references/image-recognition-and-realization.md) (4-pass visual deconstruction, 7-question self-check, smart max-3-question disambiguation, 2D-vector → 3/4 matte-clay bridge, and 4-view `preview.png` QA).
- **Complete Slicer & CAD Deliverable Set:** Every build outputs editable **`model.mjs`** (Manifold-3D parametric JS), **`.scad`** (OpenSCAD Customizer wrapper), **`.3mf`** (multi-color Bambu/Orca/Prusa project), **`.stl`**, **`.obj`**, optional analytic **`.step`** (`--cad`), **4-view `preview.png`** (`ISO 3/4 · FRONT · RIGHT · BACK`), and `<2s` resumable **`state.json`**.

---

## Verified Showcase Gallery (100% Local Builds)

Every build below was produced locally with `watertightAll: true` and verified via the automatic 4-view CAD sheet (`ISO 3/4 · FRONT · RIGHT · BACK`):

| Khmer Hanuman Khol 360° Wearable Helmet (`240 mm` · Track C) | Oni Hannya Wearable Mask (`230 mm` · Track C) |
| :---: | :---: |
| ![Hanuman Khol 240mm 360 Wearable Helmet](docs/showcase/hanuman-khol-helmet-preview.png) | ![Oni Clay3D Wearable Mask](docs/showcase/oni-clay3d-preview.png) |
| **Photo → Local GPU 360° → `4.5 mm` Hollow Wearable Shell + Bottom Neck Entry**<br>`182.7 × 244.0 × 240.0 mm` · Real open-mouth overhang, protruding snout & crown | **2D Vector → 3/4 Clay → Local GPU → `4.2 mm` Hollow Back Shell + Strap Loops**<br>`161.6 × 102.7 × 230.0 mm` · `140,448` tris · True overhanging horns & tusks |

| Oni Thin-Shell Curved Front Mask (`225 mm` · Track B · `0` GPU) | Flexible Pillow Packaging Sachet (`80 × 120 mm` · Track A · `0` GPU) |
| :---: | :---: |
| ![Oni Pure-Node Thin-Shell Mask](docs/showcase/oni-thin-shell-mask-preview.png) | ![Pillow Sachet 80x120mm 3-Part AMS CAD](docs/showcase/pillow-sachet-80x120-preview.png) |
| **Pure-Node Heightmap Sculpt (`sculpt --mode mask`, `<1.5s` on CPU)**<br>`innerFollow: 0.82` uniform thin wall · Cut-through eye holes + tucked strap loops | **Exact-mm Coded CAD ([`examples/pillow-sachet-80x120/model.mjs`](examples/pillow-sachet-80x120/model.mjs), `<0.6s`)**<br>`80.0 × 19.4 × 120.0 mm` · `3` non-overlapping AMS color parts · Serrated crimp teeth & rear fin |

| Multi-Color Schnauzer 3D Bust (`79 mm` · Track A · `0` GPU) | Unified 1-Package Distribution (`0` Install · Cross-Platform) |
| :---: | :---: |
| ![Schnauzer 4-Part Multi-Color Bust](docs/showcase/schnauzer-bust-preview.png) | **Installs complete package in 1 command across Claude Code, Antigravity (`agy`), Cursor & Codex**<br>Bundles engine, WASM, GPU script, IDE manifests, references, examples & `13/13` E2E tests into one self-contained unit. |
| **Multi-Part Coded CAD ([`examples/schnauzer-bust/model.mjs`](examples/schnauzer-bust/model.mjs), `<0.5s`)**<br>`78.7 × 71.3 × 71.4 mm` · `4` non-overlapping AMS color parts (`hull`, `loft`, `mirrorPair`, `subtract`) | `npx --yes github:azurinki/image-to-3d-agent` |

---

## Architecture

```mermaid
flowchart LR
    IMG["Reference Image"] --> REC["4-Pass Image Recognition<br/>(Archetype · Angle · Scale · Anatomy)"]
    REC -->|Exact-mm CAD| TA["Track A: Manifold-3D CAD<br/>init + build model.mjs (0 GPU)"]
    REC -->|2.5D Relief / Thin Front Mask| TB["Track B: Pure-Node Sculpt<br/>sculpt --mode relief / mask (0 GPU)"]
    REC -->|2D Vector -> 3/4 Clay or 3D Photo| TC["Track C: Local GPU 3D<br/>Hunyuan3D-2mini -> finish"]
    TA --> VER["Manifold-3D Verifier<br/>watertightAll + Tripod Z=0 + 4-view preview.png"]
    TB --> VER
    TC --> VER
    VER --> OUT["model.mjs · .scad · .3mf · .stl · .obj · .step · state.json"]
```

---

## Three 100% Local Tracks & Full Capability Matrix

| Track | Local Engine | Best For | Hardware Needed |
| :--- | :--- | :--- | :--- |
| **Track A — Coded Parametric CAD** | `init` + `build model.mjs` (Manifold-3D WASM) | Packaging die-cuts (`80×120mm` sachets), boxes, stands, mounts, enclosures, revolved vessels/lamps, brackets, multi-color geometric busts | Node.js 18+ only (`0` GPU) |
| **Track B — 2.5D Relief & Thin-Shell Mask** | `sculpt --mode relief\|mask` (Pure Node.js) | Coins, crests, emblems, wall plaques, backlit photo lithophanes (`--invert`), sleek thin-shell curved front face masks (`innerFollow: 0.82`) | Node.js 18+ only (`0` GPU) |
| **Track C — True 360° Volumetric 3D + Mesh CAD** | `generate` (Local GPU `Hunyuan3D-2mini`) → `finish` (Manifold-3D) | Full-head wearable helmets, ornate Oni/Khol masks with deep cavities & overhangs, characters, busts, creatures — or wrapping any existing `.glb`/`.stl`/`.obj` | `finish`: Node.js 18+ only · `generate`: one-time `setup-gpu` (`~3.8 GB` fp16 weights in `~/.cache/`) |

### What Ships Inside the Box

- **9 Zero-Friction CLI Commands:** `doctor`, `init`, `build`, `sculpt`, `setup-gpu`, `generate`, `finish`, `list`, `resume`.
- **Rich Parametric CAD DSL ([`references/cad-api.md`](references/cad-api.md)):**
  - **3D Primitives:** `box`, `roundedBox`, `filletBox` (all 12 edges + 8 corners), `cylinder`, `cone`, `sphere`, `ellipsoid`, `capsule`, `torus`, `wedge`.
  - **Sweeps & Surfaces:** `revolve` (`360°` or partial lathe), `loft` (multi-section organic bodies/pouches), `tube` (3D polyline sweep with variable radius tapering), `extrude` (2D polygons + holes with twist/scale).
  - **Watertight CSG & Symmetry:** `union`, `subtract`, `intersect`, `hull`, `mirrorPair`, `radialArray`, `linearArray`, `.warp()`, `.smooth()`, `.refine()`, `.ground()`, `.centerXY()`, `.scaleToHeight()`, `.scaleToMaxDim()`.
  - **Image & Mesh Finishing:** `curvedMaskFromImage`, `reliefFromImage`, `importMesh` (`.glb`/`.stl`/`.obj`/`.3mf` with automatic Y-up → Z-up & UV seam welding), `makeWearable` (`back` or `bottom` entry + optional flush strap loops), `flatBase`.
- **6 Slicer & CAD Output Formats per Build:**
  - **`.3mf`** — Multi-part color-assigned Bambu Studio / OrcaSlicer / PrusaSlicer project archive (with non-overlapping boolean part support for AMS printing).
  - **`.stl`** — Binary watertight triangle mesh.
  - **`.obj`** — Wavefront mesh for DCC / web viewers.
  - **`.scad`** — OpenSCAD Customizer wrapper synced with `params`.
  - **`.step`** — Optional analytic B-Rep CAD export via `--cad`.
  - **`preview.png` & `state.json`** — Pure-Node software-rasterized 4-view (`ISO 3/4 · FRONT · RIGHT · BACK`) inspection sheet with dimension/volume footer + instant `<2s` session resume state.
- **Built-In Engineering Safeguards:**
  - **2D-Vector → 3/4-Clay Bridge:** Prevents flat cartoon/vector art from reconstructing as `~13 mm` flat stickers on neural 3D models.
  - **Connected-Component Ink-Line Protection (`minHolePixels`):** Prevents thin black cartoon strokes from slicing trenches through Track B masks while still cutting real eye openings.
  - **Center-of-Mass Tripod `Z = 0` Balancing:** Aligns front sweeps and rear helmet/armor skirts simultaneously onto `Z = 0` (`rotX` pitch + `flatBase` + post-trim `scaleToHeight`) so display pieces never tip backward on a desk.

---

## Supported AI Harnesses & Install Modes

| Harness / Mode | Auto-Loaded Manifest in Repo | Slash / Chat Trigger |
| :--- | :--- | :--- |
| **Antigravity (`agy` IDE & CLI)** | [`GEMINI.md`](GEMINI.md) + [`SKILL.md`](SKILL.md) (or unzip to `~/.agents/skills/image-to-3d/`) | `/image-to-3d` + attach reference image |
| **Claude Code** | [`CLAUDE.md`](CLAUDE.md) + [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json) (or `~/.claude/skills/image-to-3d/`) | `/image-to-3d` + attach reference image |
| **Cursor** | [`.cursor/rules/image-to-3d.mdc`](.cursor/rules/image-to-3d.mdc) | Attach image in Composer / Agent chat |
| **OpenAI Codex CLI** | [`AGENTS.md`](AGENTS.md) + [`SKILL.md`](SKILL.md) | Reference image path + prompt |
| **Standalone Terminal CLI** | [`package.json`](package.json) / `node scripts/cad-engine.mjs` | `npm run doctor`, `npm test`, `node scripts/cad-engine.mjs ...` |

---

## Installation — 1 Complete Unified Package (`macOS` · `Windows` · `Linux`)

Every install method below delivers the **entire self-contained `image-to-3d` package as one unit** (Manifold-3D WASM kernel, pure-Node CAD/sculpt CLI, offline GPU runner, `SKILL.md` + `CLAUDE.md` + `GEMINI.md` + `AGENTS.md` + `.claude-plugin` + `.cursor/rules`, references, runnable `examples/`, and `13/13` self-tests — **never split into separate downloads**). Full details in **[`INSTALL.md`](INSTALL.md)**.

### Option A — 1-Command Full Package Install (`Recommended`)
Installs the complete unified package into **both** `~/.agents/skills/image-to-3d` (Antigravity `agy`, Codex, universal Agent Skills) and `~/.claude/skills/image-to-3d` (Claude Code), then runs `doctor` automatically:

```bash
npx --yes github:azurinki/image-to-3d-agent
```

- **Include offline 360° Local GPU sculpting (`Hunyuan3D-2mini`) in the same command:**
  ```bash
  npx --yes github:azurinki/image-to-3d-agent --gpu
  ```
- **Target a single harness or add Cursor workspace rules:**
  ```bash
  npx --yes github:azurinki/image-to-3d-agent --target agy      # ~/.agents/skills/image-to-3d only
  npx --yes github:azurinki/image-to-3d-agent --target claude   # ~/.claude/skills/image-to-3d only
  npx --yes github:azurinki/image-to-3d-agent --cursor .        # also installs .cursor/rules/image-to-3d.mdc
  ```

### Option B — Clone Repo + Run Unified Installer (`0` `npm install`)
```bash
git clone https://github.com/azurinki/image-to-3d-agent.git
cd image-to-3d-agent
npm run setup        # Installs full 1-package skill globally + verifies Manifold WASM doctor
npm test             # Runs 13 zero-dependency end-to-end tests (~4s)
# Optional: npm run setup:gpu
```

### Option C — Single-File Offline Package (`dist/image-to-3d.zip` / `dist/image-to-3d.skill`)
```bash
# macOS / Linux:
mkdir -p ~/.agents/skills && unzip -o dist/image-to-3d.zip -d ~/.agents/skills/
mkdir -p ~/.claude/skills && unzip -o dist/image-to-3d.zip -d ~/.claude/skills/
```
```powershell
# Windows PowerShell:
New-Item -ItemType Directory -Force "$HOME\.agents\skills" | Out-Null
Expand-Archive -LiteralPath .\dist\image-to-3d.zip -DestinationPath "$HOME\.agents\skills" -Force
```

### Try Shipped Examples Immediately (`examples/`)
```bash
# Track A (0 GPU, <0.7s): 80x120mm 3-Part AMS Pillow Sachet
node scripts/cad-engine.mjs build examples/pillow-sachet-80x120/model.mjs

# Track A (0 GPU, <0.5s): 4-Part Multi-Color Schnauzer 3D Bust
node scripts/cad-engine.mjs build examples/schnauzer-bust/model.mjs

# Track B (0 GPU, <1.5s): Pure-Node Thin-Shell Curved Wearable Oni Mask + Strap Loops
node scripts/cad-engine.mjs sculpt examples/oni-depth-mask/depth.png \
  --slug demo-oni-mask --mode mask --height 225 --depth 30 --wall 4.0 --arc 136 --res 180 --straps

# Track B (0 GPU, <1.0s): Flat Sculpted Wall Relief Plaque
node scripts/cad-engine.mjs sculpt examples/oni-depth-mask/depth.png \
  --slug demo-oni-plaque --mode relief --height 120 --depth 5 --wall 2.6 --res 160

# Track C (Optional Local GPU — Apple Silicon MPS / NVIDIA CUDA):
node scripts/cad-engine.mjs setup-gpu
node scripts/cad-engine.mjs generate examples/oni-clay3d/clay_3d.jpg \
  --slug demo-oni-clay3d --height 230 --wearable --wall 4.2 --entry back --straps
```

---

## Measured Local Performance

Measured locally on **Apple M5 Pro (`24 GB` unified memory, macOS `arm64`, Node `26`)**:

| Pipeline | Typical Speed | Output Geometry | Watertight |
| :--- | :---: | :--- | :---: |
| **Track A (`build` parametric CAD + `--cad` STEP)** | **`< 0.7s`** (CPU) | Exact-mm multi-part `.3mf` + `.stl` + `.scad` + `.step` | `watertightAll: true` |
| **Track B (`sculpt --mode relief` / thin-shell `--mode mask`)** | **`< 1.8s`** (CPU) | `45k–97k` tris, uniform thin wall (`~60%` lighter than solid back) | `watertightAll: true` |
| **Track C (`generate` `Hunyuan3D-2mini` fp16 + Manifold CAD finish)** | **`~7s` diffusion + `1s` decode + `2.5s` CAD** *(Octree 320–384)* | `100k–140k` tris, true 360° cavities, overhangs, hollowing & `Z=0` base | `watertightAll: true` |
| **Automated End-to-End Test Suite (`npm test`)** | **`~4.5s`** (CPU, `0` deps) | `13/13` real CLI tests across Tracks A, B, C, runnable `examples/`, unified installer & zip parity | `100%` pass |

---

## CLI Reference

```bash
# Environment Health Check & Automated Verification
node scripts/cad-engine.mjs doctor
npm test

# Track A — Exact-mm Coded 3D CAD
node scripts/cad-engine.mjs init <slug> --image <path/to/image> --title "<Title>"
node scripts/cad-engine.mjs build projects/<slug>/model.mjs --cad --note "v1 initial build"

# Track B — 2.5D Relief, Backlit Lithophane (--invert), or Thin-Shell Curved Front Mask (0 GPU)
node scripts/cad-engine.mjs sculpt <depth-or-image.png> --slug <slug> --mode relief --height 120 --depth 5 --wall 2.6
node scripts/cad-engine.mjs sculpt <photo.png> --slug <slug> --mode relief --invert --height 130 --depth 2.4 --wall 0.8
node scripts/cad-engine.mjs sculpt <depth.png> --slug <slug> --mode mask --height 230 --depth 32 --wall 4.0 --arc 136 --straps

# Track C — True 360° Volumetric Organic 3D on Your Local GPU (Apple Silicon MPS / NVIDIA CUDA)
node scripts/cad-engine.mjs setup-gpu
node scripts/cad-engine.mjs generate <path/to/image> --slug <slug> --octree 384 --target-faces 140000 --height 150 --flat-base
node scripts/cad-engine.mjs generate <path/to/image> --slug <slug> --height 240 --wearable --wall 4.5 --entry bottom

# Track C (No GPU) — Wrap Any Existing Local .glb / .stl / .obj Into Editable Parametric Code
node scripts/cad-engine.mjs finish <path/to/mesh.glb> --slug <slug> --height 210 --wearable --wall 4.2 --entry back --straps

# Instant Session Resume & Parameter Tweaks (<2s rebuild)
node scripts/cad-engine.mjs list
node scripts/cad-engine.mjs resume <slug>
node scripts/cad-engine.mjs build projects/<slug>/model.mjs --param heightMm=180 --param hollowCavity=true
```

---

## Repository Structure

```text
├── SKILL.md                                     # Portable agent skill entrypoint
├── INSTALL.md                                   # Cross-platform 1-package install guide (macOS · Windows · Linux)
├── CLAUDE.md / GEMINI.md / AGENTS.md            # Auto-loaded agent rules (Claude · AGY · Codex)
├── .claude-plugin/plugin.json                   # Native Claude Code plugin manifest
├── .cursor/rules/image-to-3d.mdc                # Native Cursor rule manifest
├── .github/workflows/ci.yml                     # Cross-platform CI (Ubuntu · macOS · Windows)
├── docs/showcase/                               # Verified 4-view CAD previews & 3-stage pipeline banner
├── examples/                                    # Ready-to-run Track A, B & C examples (0 install)
│   ├── pillow-sachet-80x120/model.mjs           # 3-part multi-color 80x120mm flexible pouch CAD
│   ├── schnauzer-bust/model.mjs                 # 4-part multi-color parametric character bust
│   ├── oni-depth-mask/depth.png                 # Pure-PNG depth map for Track B mask & relief
│   └── oni-clay3d/clay_3d.jpg                   # 3/4 matte-clay render for Track C local GPU 3D
├── references/
│   ├── image-recognition-and-realization.md     # 4-pass visual reading, questioning & tripod QA protocol
│   ├── cad-api.md                               # Manifold-3D parametric JS DSL reference
│   └── workflow-and-resume.md                   # Visual self-critique & low-token resume workflow
├── src/
│   └── cad-engine.ts                            # Full readable TypeScript source of the CAD/sculpt engine
├── scripts/
│   ├── install.mjs                              # Cross-platform unified 1-package installer & zip builder
│   ├── cad-engine.mjs                           # Pre-bundled zero-dependency Node.js CLI engine
│   ├── manifold.wasm                            # Bundled Manifold-3D WebAssembly kernel
│   └── local-3d-gpu.py                          # Offline Hunyuan3D-2mini GPU runner (MPS / CUDA / CPU)
├── test/
│   └── cad-engine.test.mjs                      # 13 zero-dependency Node.js end-to-end tests
├── dist/
│   ├── image-to-3d.zip                          # Full unified 1-package archive (~1.15 MB)
│   └── image-to-3d.skill                        # Full unified Claude / Agent skill package (~1.15 MB)
├── CHANGELOG.md
├── LICENSE                                      # MIT License
└── package.json
```

---

## Requirements & Platform Notes

- **Core (Tracks A, B, `examples/` & `finish`):** **Node.js 18+** only (`0` npm installs). PNG images decode natively in pure JavaScript on macOS, Linux, and Windows; JPG/WebP auto-convert via macOS `sips`, Python Pillow, ImageMagick, or `ffmpeg`.
- **Optional Local GPU (`setup-gpu` + `generate`):** Python 3.10+ (or `uv` for automatic Python 3.11 provisioning) + Apple Silicon Mac (`16 GB+` unified memory recommended) or NVIDIA GPU (`6 GB+` VRAM). Open weights (`tencent/Hunyuan3D-2mini`, `~3.8 GB` fp16) download once to `~/.cache/huggingface/` with zero signup and run 100% offline afterward.

---

## Optional Browser Companion ([`https://3d.azurinki.com`](https://3d.azurinki.com))

Never required — everything finishes offline inside your IDE/CLI. Optional browser tools if you want web studio renders, analytic STEP conversion, or print pricing afterward:
- **3D Orbit, Materials & Photo Shoot:** [https://3d.azurinki.com/#/render-studio](https://3d.azurinki.com/#/render-studio) *(drop `.3mf` or `.stl`)*
- **Convert STL → Editable STEP CAD:** [https://3d.azurinki.com/#/stl-to-step](https://3d.azurinki.com/#/stl-to-step) *(drop `.stl`)*
- **Print Weight & Cost Estimate:** [https://3d.azurinki.com/#/price-calculator](https://3d.azurinki.com/#/price-calculator) *(drop `.stl`)*

---

## Built By

**Kimhour — Azurinki**
Graphic Brand Designer · Web Designer · Junior AI Engineer
Web 3D Studio: [https://3d.azurinki.com](https://3d.azurinki.com) · GitHub: [@azurinki](https://github.com/azurinki) · [@TangPhuHour](https://github.com/TangPhuHour)

---

## License

MIT — see [LICENSE](LICENSE).
