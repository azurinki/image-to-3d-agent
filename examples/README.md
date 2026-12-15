# Runnable Examples (`0` Signup · `0` npm install)

Run any of these straight from a fresh `git clone` (outputs land in `projects/` or the example's `out/` folder, both ignored by git):

## 1. Track A — Exact-mm Multi-Color Parametric CAD (`0` GPU, `< 0.7s`)

```bash
# 80x120mm 3-Part Flexible Pillow Packaging Sachet (.3mf + .stl + .obj + .scad + .step + preview.png)
node scripts/cad-engine.mjs build examples/pillow-sachet-80x120/model.mjs --cad

# 4-Part Multi-Color Schnauzer 3D Bust (non-overlapping AMS color booleans)
node scripts/cad-engine.mjs build examples/schnauzer-bust/model.mjs
```

## 2. Track B — Pure-Node Thin-Shell Curved Wearable Mask & Relief (`0` GPU, `< 1.8s`)

```bash
# Curved hollow wearable front mask (4.0mm thin-shell wall, cut-through eye holes & flush strap loops)
node scripts/cad-engine.mjs sculpt examples/oni-depth-mask/depth.png \
  --slug demo-oni-mask --mode mask --height 225 --depth 30 --wall 4.0 --arc 136 --res 180 --straps

# Flat sculpted wall medallion / emblem plaque from the same heightmap
node scripts/cad-engine.mjs sculpt examples/oni-depth-mask/depth.png \
  --slug demo-oni-plaque --mode relief --height 120 --depth 5 --wall 2.6 --res 160
```

## 3. Track C — True 360° Volumetric Organic 3D on Local GPU (`Apple Silicon MPS` / `NVIDIA CUDA`)

```bash
# One-time isolated GPU venv + open-weight Hunyuan3D-2mini download (~3.8 GB fp16, zero signup)
node scripts/cad-engine.mjs setup-gpu

# Reconstruct true 360° Samurai Kabuto Skull Mask (150mm tall, flat Z=0 display base)
node scripts/cad-engine.mjs generate examples/samurai-kabuto-clay/clay_3d.jpg \
  --slug demo-samurai-kabuto --height 150 --flat-base --rot 78.5,0,0
```
