// Parametric 3D Packaging Prototype: Flexible Pillow Sachet (80 x 120 mm)
// Exact die-cut dimensions:
//   Total Width:        80 mm
//   Total Height:      120 mm
//   Top Crimp Seal:     10 mm (sawtooth tear edge + horizontal heat-seal ribs)
//   Filled Body:       100 mm (inflated pillow pouch with waist pull-in & rear fin seam)
//   Bottom Crimp Seal:  10 mm (sawtooth tear edge + horizontal heat-seal ribs)
//
// Run locally (0 GPU, <0.7s):
//   node scripts/cad-engine.mjs build examples/pillow-sachet-80x120/model.mjs

export const meta = {
  title: 'Pillow Sachet 80x120mm',
  notes: '1:1 physical 3D pillow-pack sachet (80x120mm, 10mm serrated heat-seal crimps top & bottom, 100mm inflated pouch body with waist pull-in, and rear vertical fin seam) split into 3 non-overlapping AMS color parts.',
};

export const params = {
  width: 80,              // total die-cut width (mm)
  totalHeight: 120,       // total die-cut height tip-to-tip (mm)
  topSealHeight: 10,      // top heat-seal band (mm)
  bottomSealHeight: 10,   // bottom heat-seal band (mm)
  sealThickness: 2.2,     // printable thickness of flat crimped seal bands (mm)
  puffDepth: 18,          // max filled belly thickness at center (mm)
  waistPullIn: 2.6,       // inward side curvature per side when inflated (mm)
  teethCount: 26,         // sawtooth zigzag teeth across 80mm edge
  toothDepth: 1.5,        // zigzag tooth height (mm)
  crimpGrooves: 4,        // horizontal heat-seal grooves per seal band
  crimpGrooveDepth: 0.35, // groove recess depth on front & back (mm)
  backFinWidth: 9,        // folded rear center fin seam width (mm)
  backFinProtrusion: 1.4, // rear center fin thickness (mm)
  bodyColor: '#f5ead6',   // Cream pouch body
  sealColor: '#d99335',   // Amber crimp seal bands
  finColor: '#e8d5b5',    // Rear fin seam accent
};

function buildSerratedSeal(cad, p, isTop) {
  const w = p.width;
  const h = isTop ? p.topSealHeight : p.bottomSealHeight;
  const n = Math.max(4, Math.round(p.teethCount));
  const toothW = w / n;
  const td = Math.min(p.toothDepth, h * 0.35);

  const pts = [];
  if (isTop) {
    pts.push([-w / 2, -0.8]);
    pts.push([w / 2, -0.8]);
    pts.push([w / 2, h - td]);
    for (let i = n; i >= 1; i--) {
      const xTip = -w / 2 + (i - 0.5) * toothW;
      const xVal = -w / 2 + (i - 1) * toothW;
      pts.push([xTip, h]);
      pts.push([xVal, h - td]);
    }
  } else {
    pts.push([-w / 2, td]);
    for (let i = 0; i < n; i++) {
      const xTip = -w / 2 + (i + 0.5) * toothW;
      const xVal = -w / 2 + (i + 1) * toothW;
      pts.push([xTip, 0]);
      pts.push([xVal, td]);
    }
    pts.push([w / 2, h + 0.8]);
    pts.push([-w / 2, h + 0.8]);
  }

  let seal = cad
    .extrude(pts, p.sealThickness, { center: true })
    .rotate(90, 0, 0);

  if (isTop) {
    seal = seal.translate(0, 0, p.totalHeight - h);
  }

  if (p.crimpGrooves > 0 && p.crimpGrooveDepth > 0.05) {
    const zBase = isTop ? p.totalHeight - h : 0;
    const zStart = isTop ? zBase + 1.2 : zBase + td + 1.0;
    const zEnd = isTop ? p.totalHeight - td - 1.0 : zBase + h - 1.2;
    const grooveCutters = [];
    for (let g = 0; g < p.crimpGrooves; g++) {
      const t = p.crimpGrooves === 1 ? 0.5 : g / (p.crimpGrooves - 1);
      const gz = zStart + (zEnd - zStart) * t;
      const bar = cad.box(w + 2, p.crimpGrooveDepth * 2, 0.65, { center: true });
      grooveCutters.push(bar.translate(0, -p.sealThickness / 2, gz));
      grooveCutters.push(bar.translate(0, p.sealThickness / 2, gz));
    }
    seal = cad.subtract(seal, ...grooveCutters);
  }

  return seal;
}

function buildPillowBody(cad, p) {
  const z0 = p.bottomSealHeight;
  const z1 = p.totalHeight - p.topSealHeight;
  const bodyH = z1 - z0;
  const slices = 34;
  const ringSegs = 88;
  const halfSealT = p.sealThickness / 2;
  const maxHalfT = Math.max(halfSealT + 1, p.puffDepth / 2);

  const sections = [];
  for (let s = 0; s <= slices; s++) {
    const v = s / slices;
    const z = z0 + v * bodyH;
    const symPuff = Math.pow(Math.sin(Math.PI * v), 0.72);
    const gravityBias = 1 + 0.08 * Math.sin(Math.PI * v) * (1 - 2 * v);
    const puff = Math.max(0, Math.min(1.06, symPuff * gravityBias));
    const halfW = p.width / 2 - p.waistPullIn * symPuff;
    const centerHalfT = halfSealT + (maxHalfT - halfSealT) * puff;

    const transitionZone =
      Math.sin(Math.PI * Math.min(1, v * 5)) * (v < 0.2 ? 1 : 0) +
      Math.sin(Math.PI * Math.min(1, (1 - v) * 5)) * (v > 0.8 ? 1 : 0);

    const pts = [];
    for (let i = 0; i < ringSegs; i++) {
      const a = (Math.PI * 2 * i) / ringSegs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = halfW * ca;
      const absSa = Math.abs(sa);
      const edgeT = halfSealT * 0.92;
      const lensShape = Math.pow(absSa, 0.82);
      const subtleCrease = 1 + 0.04 * transitionZone * Math.cos(6 * a);
      const yMag = (edgeT + (centerHalfT - edgeT) * lensShape) * subtleCrease;
      const y = Math.sign(sa) * yMag * Math.pow(absSa, 0.18);
      pts.push([x, y]);
    }
    sections.push({ z, points: pts });
  }

  return cad.loft(sections, { segs: ringSegs });
}

function buildBackFinSeam(cad, p) {
  const z0 = p.bottomSealHeight;
  const z1 = p.totalHeight - p.topSealHeight;
  const bodyH = z1 - z0;
  const slices = 22;
  const halfSealT = p.sealThickness / 2;
  const maxHalfT = Math.max(halfSealT + 1, p.puffDepth / 2);

  const sections = [];
  for (let s = 0; s <= slices; s++) {
    const v = s / slices;
    const z = z0 + v * bodyH;
    const symPuff = Math.pow(Math.sin(Math.PI * v), 0.72);
    const gravityBias = 1 + 0.08 * Math.sin(Math.PI * v) * (1 - 2 * v);
    const puff = Math.max(0, Math.min(1.06, symPuff * gravityBias));
    const backY = halfSealT + (maxHalfT - halfSealT) * puff;
    const finOut = backY + p.backFinProtrusion * (0.35 + 0.65 * symPuff);

    const xL = -1.2;
    const xR = p.backFinWidth - 1.2;
    const yIn = backY - 1.4;
    sections.push({
      z,
      points: [
        [xL, yIn],
        [xR, yIn],
        [xR, finOut - 0.3],
        [xL + 0.8, finOut],
      ],
    });
  }
  return cad.loft(sections, { segs: 24 });
}

export function build(cad, p) {
  const bodyRaw = buildPillowBody(cad, p);
  const topSeal = buildSerratedSeal(cad, p, true);
  const bottomSeal = buildSerratedSeal(cad, p, false);
  const seals = cad.union(topSeal, bottomSeal);
  const finRaw = buildBackFinSeam(cad, p);

  const cleanFin = cad.subtract(finRaw, bodyRaw, seals);
  const cleanBody = cad.subtract(bodyRaw, seals);

  return [
    cad.part('Sachet Pillow Body (100mm)', cleanBody, p.bodyColor),
    cad.part('Top & Bottom Crimped Seals (10mm)', seals, p.sealColor),
    cad.part('Back Fin Seal', cleanFin, p.finColor),
  ];
}
