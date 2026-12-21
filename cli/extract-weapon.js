#!/usr/bin/env node
// Extract a portable weapon diff layer (plus auto-tagged mask_id) from any WEAPON_X + WEAPON_NONE pair
import fs from 'node:fs';
import path from 'node:path';
import { readPng, writePng } from './png-io.js';
import { extractWeaponDiff } from '../src/core/weapon-diff.js';

const [weaponPath, nonePath, outPrefix] = process.argv.slice(2);
if (!weaponPath || !nonePath || !outPrefix) {
  console.log('Usage: node cli/extract-weapon.js <WEAPON_X.png> <WEAPON_NONE.png> <outPrefix>');
  console.log('Example: node cli/extract-weapon.js rifle.png none.png ./weapons/WEAPON_RIFLE');
  process.exit(1);
}

const { diffImg, maskImg, extractedPx } = extractWeaponDiff(readPng(weaponPath), readPng(nonePath));
fs.mkdirSync(path.dirname(path.resolve(outPrefix)), { recursive: true });
writePng(`${outPrefix}_diff.png`, diffImg);
writePng(`${outPrefix}_mask.png`, maskImg);
console.log(`Extracted ${extractedPx} weapon pixels ->\n  ${outPrefix}_diff.png\n  ${outPrefix}_mask.png`);
