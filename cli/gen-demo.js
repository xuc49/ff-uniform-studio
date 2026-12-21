#!/usr/bin/env node
// Generate a 100% original CC0 synthetic demo template on disk (both Mode A flat & Mode B masked)
import fs from 'node:fs';
import path from 'node:path';
import { generateCC0DemoTemplate } from '../src/core/demo-template.js';
import { writePng } from './png-io.js';

const args = process.argv.slice(2);
const scale = Number(args[0] || 1);
const outDir = path.resolve(args[1] || 'local_templates/demo_cc0');

const demo = generateCC0DemoTemplate(scale);
const maskedDir = path.join(outDir, 'masked');
const flatDir = path.join(outDir, 'flat');
fs.mkdirSync(path.join(maskedDir, 'weapons'), { recursive: true });
fs.mkdirSync(flatDir, { recursive: true });

writePng(path.join(maskedDir, 'base_gray.png'), demo.baseGray);
writePng(path.join(maskedDir, 'mask_id.png'), demo.maskId);
writePng(path.join(maskedDir, 'profile_gray.png'), demo.profileBaseGray);
writePng(path.join(maskedDir, 'profile_mask.png'), demo.profileMaskId);
for (const [wt, layer] of Object.entries(demo.weaponLayers)) {
  writePng(path.join(maskedDir, 'weapons', `WEAPON_${wt}_gray.png`), layer.grayImg);
  writePng(path.join(maskedDir, 'weapons', `WEAPON_${wt}_mask.png`), layer.maskImg);
}
for (const [wt, img] of Object.entries(demo.flatSheets)) {
  writePng(path.join(flatDir, `WEAPON_${wt}.png`), img);
}
writePng(path.join(flatDir, 'uniform_profile.png'), demo.profileFlat);

console.log(`Generated CC0 demo template (scale=${scale}x, ${demo.baseGray.width}x${demo.baseGray.height}) in:\n  ${outDir}`);
