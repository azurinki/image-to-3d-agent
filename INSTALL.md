# Installation Guide — Unified 1-Package Setup (`macOS` · `Windows` · `Linux`)

**Image to 3D Agent** installs as **one complete, self-contained package** (`image-to-3d/`). You never have to stitch together separate scripts, WASM files, prompt references, or IDE configs — every install method below delivers the **entire engine, Manifold-3D WASM kernel, GPU runner, agent manifests, references, runnable examples, and test suite in a single package**.

## Prerequisites

- **Required (All Tracks A, B & `finish`):** **[Node.js 18+](https://nodejs.org)** (`node -v` shows `v18` or higher) and **`git`** (for Methods 1–2). Zero `npm install`, zero Blender, zero OpenSCAD, zero cloud API keys.
- **Optional (Track C `generate` — Offline 360° Local GPU Sculpting):** **Python 3.10+** (or **[`uv`](https://docs.astral.sh/uv/)**, which provisions Python 3.11 automatically) on an Apple Silicon Mac (`16 GB+` unified memory recommended) or Windows/Linux PC with NVIDIA GPU (`6 GB+` VRAM).

---

## Method 1 — 1-Command Full Package Install (`Recommended`)

Run **one command** in Terminal (macOS / Linux) or PowerShell / Command Prompt (Windows). It downloads the repo and installs the **complete unified package** into **both** `~/.agents/skills/image-to-3d` (Antigravity `agy`, OpenAI Codex, universal Agent Skills) and `~/.claude/skills/image-to-3d` (Claude Code), then runs an automatic `doctor` verification:

```bash
npx --yes github:azurinki/image-to-3d-agent
```

### Optional Installer Flags

```bash
# Install the full package AND set up offline 360° GPU sculpting (Hunyuan3D-2mini) in 1 command:
npx --yes github:azurinki/image-to-3d-agent --gpu

# Install only for Antigravity / Codex (~/.agents/skills/image-to-3d):
npx --yes github:azurinki/image-to-3d-agent --target agy

# Install only for Claude Code (~/.claude/skills/image-to-3d):
npx --yes github:azurinki/image-to-3d-agent --target claude

# Also drop the native Cursor rule into your current workspace (.cursor/rules/image-to-3d.mdc):
npx --yes github:azurinki/image-to-3d-agent --cursor .
```

---

## Method 2 — Git Clone + Offline Installer (Full Repo & Global Skill Sync)

Best if you want a permanent local workspace folder for your `projects/` alongside the global `/image-to-3d` skill:

```bash
git clone https://github.com/azurinki/image-to-3d-agent.git
cd image-to-3d-agent

# 1. Install the full unified package globally + run doctor health check:
npm run setup

# 2. (Optional) Run the 13 end-to-end automated verification tests (~4s, 0 dependencies):
npm test

# 3. (Optional) One-time offline local GPU setup (~3.8 GB open weights, zero signup):
npm run setup:gpu
```

*(Note: No `npm install` is needed! `npm run setup` executes pure Node.js `scripts/install.mjs` directly.)*

---

## Method 3 — Single-File Offline Zip / `.skill` Archive (`0` Git / `0` Network)

Every release ships [`dist/image-to-3d.zip`](dist/image-to-3d.zip) and [`dist/image-to-3d.skill`](dist/image-to-3d.skill), each containing the **entire unified `image-to-3d/` package in one file**.

### macOS & Linux (`zsh` / `bash`)
```bash
# For Antigravity (agy), Codex & universal ~/.agents harnesses:
mkdir -p ~/.agents/skills && unzip -o dist/image-to-3d.zip -d ~/.agents/skills/

# For Claude Code:
mkdir -p ~/.claude/skills && unzip -o dist/image-to-3d.zip -d ~/.claude/skills/
```

### Windows (`PowerShell`)
```powershell
# For Antigravity (agy), Codex & universal ~/.agents harnesses:
New-Item -ItemType Directory -Force "$HOME\.agents\skills" | Out-Null
Expand-Archive -LiteralPath .\dist\image-to-3d.zip -DestinationPath "$HOME\.agents\skills" -Force

# For Claude Code:
New-Item -ItemType Directory -Force "$HOME\.claude\skills" | Out-Null
Expand-Archive -LiteralPath .\dist\image-to-3d.zip -DestinationPath "$HOME\.claude\skills" -Force
```

### Claude / Agent GUI Skill Import
Upload or drag-and-drop **`dist/image-to-3d.skill`** directly into your agent's Skill Manager UI.

---

## Verify Your Installation (`< 5 Seconds`)

Run `doctor` on your installed package to confirm `ok: true`:

```bash
# macOS / Linux:
node ~/.agents/skills/image-to-3d/scripts/cad-engine.mjs doctor

# Windows PowerShell:
node "$HOME\.agents\skills\image-to-3d\scripts\cad-engine.mjs" doctor
```

Expected output: `"ok": true`, `"wasm": { "ok": true }`, `"imageDecoders": ["png-native", ...]`.

### How to Use It in Your AI IDE / CLI

1. Open **Antigravity (`agy`)**, **Claude Code**, **Cursor**, or **Codex**.
2. Attach any reference image (product die-cut, sketch, vector emblem, mask, bust, or photo).
3. Type **`/image-to-3d`** (or *"turn this image into a printable 3D model"*).
   - If your request is unambiguous (*"make this an 80x120mm sachet"* or *"230mm wearable mask"*), the agent builds `v1` immediately.
   - If the object form is open-ended, the agent asks at most 2–3 quick multiple-choice questions (object type, target millimeter size, functional cutouts/base) and outputs `.3mf`, `.stl`, `.obj`, `.scad`, `model.mjs`, and a 4-view `preview.png`.

---

## Updating or Uninstalling

- **Update to latest:** Re-run `npx --yes github:azurinki/image-to-3d-agent` (overwrites skill files cleanly in place without touching any of your saved 3D builds in `projects/`).
- **Uninstall:** Delete `~/.agents/skills/image-to-3d` and/or `~/.claude/skills/image-to-3d` (plus `~/.cache/image-to-3d-gpu` if you ran `--gpu`).
