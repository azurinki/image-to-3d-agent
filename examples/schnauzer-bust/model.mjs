// Parametric 3D CAD Example: Multi-Color Schnauzer 3D Bust (4 AMS Parts)
// Run locally (0 GPU, <0.6s):
//   node scripts/cad-engine.mjs build examples/schnauzer-bust/model.mjs

export const meta = {
  title: 'Schnauzer 3D Bust',
  notes: 'Full 3D sculptural Schnauzer bust with folded floppy ears, bushy white eyebrows, protruding mustache/beard muzzle, inset eyes, and display plinth (4 non-overlapping multi-color .3mf parts).',
};

export const params = {
  headWidth: 44,
  headDepth: 48,
  headHeight: 46,
  earDrop: 24,
  earFlare: 26,
  snoutReach: 22,
  beardDrop: 22,
  neckHeight: 16,
  plinthRadius: 27,
  plinthHeight: 8,
  furColor: '#45484c',
  beardColor: '#f8fafc',
  accentColor: '#111827',
  plinthColor: '#27303f',
};

export function build(cad, p) {
  const headZ = p.plinthHeight + p.neckHeight + p.headHeight * 0.45;

  const plinth = cad.union(
    cad.cylinder(p.plinthHeight * 0.65, p.plinthRadius, p.plinthRadius, 64),
    cad.cylinder(p.plinthHeight * 0.35, p.plinthRadius, p.plinthRadius - 3, 64).translate(0, 0, p.plinthHeight * 0.65),
  );

  const neck = cad.loft([
    { z: p.plinthHeight - 1, rx: p.plinthRadius * 0.72, ry: p.plinthRadius * 0.66 },
    { z: p.plinthHeight + p.neckHeight * 0.55, rx: p.headWidth * 0.36, ry: p.headDepth * 0.38, cy: 2 },
    { z: headZ - 4, rx: p.headWidth * 0.42, ry: p.headDepth * 0.44, cy: 1 },
  ]);

  const skull = cad.hull(
    cad.ellipsoid(p.headWidth * 0.48, p.headDepth * 0.50, p.headHeight * 0.46, 40).translate(0, 2, headZ + 2),
    cad.ellipsoid(p.headWidth * 0.42, p.headDepth * 0.44, p.headHeight * 0.34, 36).translate(0, -6, headZ - 6),
  );

  const muzzleBridge = cad.hull(
    cad.ellipsoid(11, 10, 8, 28).translate(0, -p.headDepth * 0.32, headZ - 3),
    cad.ellipsoid(9.5, 9, 7, 28).translate(0, -p.headDepth * 0.42 - p.snoutReach * 0.52, headZ - 7),
  );

  const earBase = cad.sphere(6.5, 24).translate(p.headWidth * 0.38, 1, headZ + p.headHeight * 0.38);
  const earCrest = cad.ellipsoid(5.5, 8.5, 5.5, 24).translate(p.headWidth * 0.52, -1, headZ + p.headHeight * 0.46);
  const earMid = cad.ellipsoid(4.5, 9.5, 6.5, 24).translate(p.headWidth * 0.52 + p.earFlare * 0.46, -2, headZ + p.headHeight * 0.16);
  const earTip = cad.ellipsoid(3.4, 5.5, 5.5, 24).translate(p.headWidth * 0.52 + p.earFlare * 0.36, -1, headZ + p.headHeight * 0.38 - p.earDrop);
  const rightEar = cad.union(
    cad.hull(earBase, earCrest),
    cad.hull(earCrest, earMid),
    cad.hull(earMid, earTip),
  );
  const ears = cad.mirrorPair(rightEar, 'x');
  const furBody = cad.union(neck, skull, muzzleBridge, ears);

  const mustacheRight = cad.union(
    cad.hull(
      cad.ellipsoid(10.5, 9.5, 8.5, 28).translate(8, -p.headDepth * 0.40 - p.snoutReach * 0.34, headZ - 11),
      cad.ellipsoid(8.5, 7.5, 7.5, 24).translate(17, -p.headDepth * 0.33 - p.snoutReach * 0.18, headZ - 16),
      cad.ellipsoid(5.5, 5.5, 6.0, 20).translate(21, -p.headDepth * 0.24, headZ - 21),
    ),
    cad.hull(
      cad.ellipsoid(9, 8.5, 7.5, 24).translate(7, -p.headDepth * 0.38 - p.snoutReach * 0.28, headZ - 17),
      cad.ellipsoid(6.5, 6.5, 6.5, 20).translate(12, -p.headDepth * 0.34 - p.snoutReach * 0.16, headZ - 25),
    ),
  );
  const chinBeard = cad.hull(
    cad.ellipsoid(13, 11, 8.5, 28).translate(0, -p.headDepth * 0.36 - p.snoutReach * 0.26, headZ - 18),
    cad.ellipsoid(9.5, 9, 7, 24).translate(0, -p.headDepth * 0.32 - p.snoutReach * 0.18, headZ - 12 - p.beardDrop * 0.72),
    cad.ellipsoid(4.8, 5.5, 4.5, 20).translate(0, -p.headDepth * 0.28 - p.snoutReach * 0.12, headZ - 12 - p.beardDrop),
  );

  const browRight = cad.hull(
    cad.ellipsoid(4.8, 4.2, 4.2, 20).translate(6.5, -p.headDepth * 0.42, headZ + 11.5),
    cad.ellipsoid(5.5, 4.5, 4.0, 20).translate(13.5, -p.headDepth * 0.38, headZ + 13.5),
    cad.ellipsoid(3.4, 3.2, 2.8, 18).translate(19.5, -p.headDepth * 0.28, headZ + 10.5),
  );
  const eyebrows = cad.mirrorPair(browRight, 'x');
  const whiteFurRaw = cad.union(cad.mirrorPair(mustacheRight, 'x'), chinBeard, eyebrows);

  const nose = cad.hull(
    cad.ellipsoid(7.2, 5.5, 5.2, 28).translate(0, -p.headDepth * 0.45 - p.snoutReach * 0.78, headZ - 6.2),
    cad.ellipsoid(4.2, 4.2, 3.8, 24).translate(0, -p.headDepth * 0.44 - p.snoutReach * 0.76, headZ - 10.2),
  );
  const rightEye = cad.ellipsoid(4.6, 3.8, 4.4, 28).translate(11.5, -p.headDepth * 0.43, headZ + 3.2);
  const darkAccents = cad.union(nose, cad.mirrorPair(rightEye, 'x'));

  const cleanWhite = cad.subtract(whiteFurRaw, darkAccents);
  const cleanFur = cad.subtract(furBody, cleanWhite, darkAccents, plinth);

  return [
    cad.part('Display Plinth', plinth, p.plinthColor),
    cad.part('Charcoal Head & Ears', cleanFur, p.furColor),
    cad.part('White Beard & Eyebrows', cleanWhite, p.beardColor),
    cad.part('Eyes & Nose', darkAccents, p.accentColor),
  ];
}
