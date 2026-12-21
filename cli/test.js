#!/usr/bin/env node
// Automated end-to-end self-test for FF-Uniform-Studio (both Mode A flat & Mode B masked, 1x & 2x HD,
// weapon extraction, 16-slot profile packing, ZIP creation, and sprite auditing!)

import assert from 'node:assert/strict';
import { generateCC0DemoTemplate } from '../src/core/demo-template.js';
import { CAMO_PRESETS, extractPaletteFromProfile } from '../src/core/camo.js';
import { redressFlat, redressMasked } from '../src/core/redress.js';
import { extractWeaponDiff, applyWeaponDiff } from '../src/core/weapon-diff.js';
import { packProfileStrip } from '../src/core/profile-packer.js';
import { auditBatch } from '../src/core/auditor.js';
import { buildZip } from '../src/core/zip.js';
import { encodePngBuffer, decodePngBuffer } from './png-io.js';

console.log('Running FF-Uniform-Studio self-test...');

// 1. Generate CC0 demo templates at 1x (384x320) and 2x HD (768x640)
const demo1x = generateCC0DemoTemplate(1);
assert.equal(demo1x.baseGray.width, 384);
assert.equal(demo1x.baseGray.height, 320);

const demo2x = generateCC0DemoTemplate(2);
assert.equal(demo2x.baseGray.width, 768);
assert.equal(demo2x.baseGray.height, 640);

// 2. Test Mode B (Blender lossless baseGray + maskId + weaponLayer) at 1x and 2x HD
const mNone = redressMasked({
  baseGray: demo1x.baseGray,
  maskId: demo1x.maskId,
  camo: CAMO_PRESETS.arid_digital,
});
const mRifle = redressMasked({
  baseGray: demo1x.baseGray,
  maskId: demo1x.maskId,
  weaponLayer: demo1x.weaponLayers.RIFLE,
  camo: CAMO_PRESETS.arid_digital,
  weaponStyle: 'g3_olive',
});
const mRpg2x = redressMasked({
  baseGray: demo2x.baseGray,
  maskId: demo2x.maskId,
  weaponLayer: demo2x.weaponLayers.RPG,
  camo: CAMO_PRESETS.woodland_m81,
  weaponStyle: 'rpg_olive',
});
assert.equal(mRpg2x.width, 768);
assert.equal(mRpg2x.height, 640);

// 3. Test Mode A (Flat template auto-segmentation) + Weapon Diff Extraction & Overlay
const fNone = redressFlat({
  targetImg: demo1x.flatSheets.NONE,
  noneImg: demo1x.flatSheets.NONE,
  isUnarmed: true,
  camo: CAMO_PRESETS.flecktarn,
});
const fLmg = redressFlat({
  targetImg: demo1x.flatSheets.LMG,
  noneImg: demo1x.flatSheets.NONE,
  isUnarmed: false,
  camo: CAMO_PRESETS.flecktarn,
  weaponStyle: 'metal_black',
});
const { diffImg, extractedPx } = extractWeaponDiff(demo1x.flatSheets.SMG, demo1x.flatSheets.NONE);
assert.ok(extractedPx > 200, `Expected >200 extracted weapon pixels, got ${extractedPx}`);
const fSmg = applyWeaponDiff(fNone, diffImg, { camo: CAMO_PRESETS.flecktarn, weaponStyle: 'ak_wood' });

// 4. Test Custom Seamless Camo Texture Mode
const tex = { width: 8, height: 8, data: new Uint8Array(8 * 8 * 4) };
for (let i = 0; i < 64; i++) {
  tex.data[i * 4] = i % 2 ? 120 : 80;
  tex.data[i * 4 + 1] = i % 3 ? 130 : 90;
  tex.data[i * 4 + 2] = 60;
  tex.data[i * 4 + 3] = 255;
}
const mTex = redressMasked({
  baseGray: demo1x.baseGray,
  maskId: demo1x.maskId,
  camo: { mode: 'texture', texture: tex, textureScale: 1 },
});
assert.equal(mTex.width, 384);

// 5. Test 16-slot Side Profile Packer + Auto Palette Extraction
const synthFrame = { width: 120, height: 200, data: new Uint8Array(120 * 200 * 4) };
for (let y = 10; y < 190; y++) {
  for (let x = 35; x < 85; x++) {
    const i = (y * 120 + x) * 4;
    synthFrame.data[i] = y < 35 ? 140 : y < 52 ? 170 : 120;
    synthFrame.data[i + 1] = y < 35 ? 115 : y < 52 ? 115 : 95;
    synthFrame.data[i + 2] = y < 35 ? 80 : y < 52 ? 80 : 62;
    synthFrame.data[i + 3] = 255;
  }
}
const packed = packProfileStrip({ 0: synthFrame, 2: synthFrame }, { autoFill: true });
assert.equal(packed.width, 1024);
assert.equal(packed.height, 110);
assert.equal(Object.keys(packed.filledMap).length, 14); // 16 slots minus 2 reserved empty slots (13, 14)

const extractedPal = extractPaletteFromProfile(packed);
assert.equal(extractedPal.colors.length, 5);

// 6. Test PNG roundtrip + ZIP builder + Sprite Auditor
const pngBytes = encodePngBuffer(mRifle);
const decoded = decodePngBuffer(pngBytes);
assert.equal(decoded.width, 384);
assert.equal(decoded.height, 320);

const zipBytes = buildZip([
  { name: 'uniform_demo/uniform_game_demo_WEAPON_NONE.png', data: encodePngBuffer(mNone) },
  { name: 'uniform_demo/uniform_game_demo_WEAPON_RIFLE.png', data: pngBytes },
  { name: 'uniform_demo/uniform_profile_demo.png', data: encodePngBuffer(packed) },
]);
assert.equal(zipBytes[0], 0x50); // 'P'
assert.equal(zipBytes[1], 0x4b); // 'K'

const audit = auditBatch([
  { name: 'uniform_demo/uniform_game_demo_WEAPON_NONE.png', img: mNone },
  { name: 'uniform_demo/uniform_game_demo_WEAPON_RIFLE.png', img: mRifle },
  { name: 'uniform_demo/uniform_game_demo_WEAPON_LMG.png', img: fLmg },
  { name: 'uniform_demo/uniform_game_demo_WEAPON_SMG.png', img: fSmg },
  { name: 'uniform_demo/uniform_game_demo_WEAPON_RPG.png', img: mRpg2x },
  { name: 'uniform_demo/uniform_profile_demo.png', img: packed },
]);
assert.equal(audit.errors, 0, `Audit had errors: ${JSON.stringify(audit.reports.map(r => r.issues))}`);

console.log('ALL TESTS PASSED!');
console.log(`  Mode B 1x/2x HD: OK | Mode A Flat + Weapon Diff (${extractedPx}px): OK`);
console.log(`  Profile 16-slot Packer: OK | ZIP (${(zipBytes.length / 1024).toFixed(1)}KB): OK | Audit Errors: ${audit.errors}`);
