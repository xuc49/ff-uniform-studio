#!/usr/bin/env node
// Batch builder: reads a units JSON manifest and outputs ready-to-pack uniform_<code>/ folders
// Supports BOTH Mode A ("flat") and Mode B ("masked" Blender grayscale + mask_id + weapons)
// as well as 16-slot side-profile packing & automatic audit verification!

import fs from 'node:fs';
import path from 'node:path';
import { readPng, writePng } from './png-io.js';
import { CAMO_PRESETS, SKIN_PRESETS, extractPaletteFromProfile } from '../src/core/camo.js';
import { redressFlat, redressMasked, redressProfileFlat, redressProfileMasked } from '../src/core/redress.js';
import { applyWeaponDiff } from '../src/core/weapon-diff.js';
import { packProfileStrip } from '../src/core/profile-packer.js';
import { checkCode, unitPaths } from '../src/core/project.js';
import { auditSpriteImage, summarizeReports } from '../src/core/auditor.js';
import { generateSquadXml } from '../src/core/squad-xml.js';

const manifestPath = process.argv[2];
if (!manifestPath) {
  console.log('Usage: node cli/build.js <units.json> [outDir]');
  process.exit(1);
}

const manifestDir = path.dirname(path.resolve(manifestPath));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const outRoot = process.argv[3]
  ? path.resolve(process.argv[3])
  : manifest.outDir
    ? path.resolve(manifestDir, manifest.outDir)
    : path.join(manifestDir, 'dist');
fs.mkdirSync(outRoot, { recursive: true });

function resolvePath(p) {
  if (!p) return null;
  return path.isAbsolute(p) ? p : path.resolve(manifestDir, p);
}

function buildCamoConfig(unit) {
  const preset = typeof unit.camo === 'string' ? CAMO_PRESETS[unit.camo] : null;
  let cfg = preset ? { ...preset } : typeof unit.camo === 'object' ? { ...unit.camo } : { ...CAMO_PRESETS.arid_digital };

  if (unit.camoTexture) {
    cfg.mode = 'texture';
    cfg.texture = readPng(resolvePath(unit.camoTexture));
    cfg.textureScale = unit.camoTextureScale ?? 1.0;
  } else if (unit.paletteFromProfile) {
    const ext = extractPaletteFromProfile(readPng(resolvePath(unit.paletteFromProfile)));
    cfg.colors = ext.colors;
    cfg.helmetBoost = unit.helmetBoost ?? ext.helmetBoost;
    if (!unit.skin) unit.skin = ext.skin;
  }

  if (unit.helmetBoost !== undefined) cfg.helmetBoost = unit.helmetBoost;
  if (unit.helmetColor !== undefined) cfg.helmetColor = unit.helmetColor;
  if (unit.camoScale !== undefined) cfg.scale = unit.camoScale;
  if (unit.camoPattern !== undefined) cfg.pattern = unit.camoPattern;
  if (unit.camoSeed !== undefined) cfg.seed = unit.camoSeed;
  return cfg;
}

const AUTO_WEAPON_STYLE = {
  RIFLE: 'g3_olive',
  LMG: 'metal_black',
  SMG: 'ak_wood',
  RPG: 'rpg_olive',
};

function discoverDefaultWeapons(tplDir, mode) {
  if (mode === 'masked') {
    const wDir = path.join(tplDir, 'weapons');
    if (!fs.existsSync(wDir)) return ['NONE'];
    const found = fs.readdirSync(wDir)
      .map((f) => f.match(/^WEAPON_(.+)_gray\.png$/i))
      .filter(Boolean)
      .map((m) => m[1].toUpperCase())
      .filter((k) => k !== 'NONE');
    return ['NONE', ...found];
  } else {
    if (!fs.existsSync(tplDir)) return ['NONE', 'RIFLE', 'LMG'];
    const found = fs.readdirSync(tplDir)
      .map((f) => f.match(/^WEAPON_(.+)\.png$/i))
      .filter(Boolean)
      .map((m) => m[1].toUpperCase())
      .filter((k) => k !== 'NONE');
    return ['NONE', ...found];
  }
}

const reports = [];
const codes = new Set();
for (const unit of manifest.units || []) {
  const key = checkCode(unit.code).toLowerCase();
  if (codes.has(key)) throw new Error('Duplicate unit: ' + key);
  codes.add(key);
}

for (const unit of manifest.units || []) {
  const code = unit.code;
  if (!code) throw new Error('Every unit entry must specify "code"');
  const paths = unitPaths(code, manifest.layout);
  const unitOut = path.join(outRoot, paths.dir);
  const usedWeapons = [];
  fs.mkdirSync(unitOut, { recursive: true });

  const camo = buildCamoConfig(unit);
  const skin = SKIN_PRESETS[unit.skin] || unit.skin || camo.skin || '#a87452';
  const webbing = unit.webbing || camo.webbing || '#6e6040';
  const boots = unit.boots || camo.boots || '#242528';
  const patch = unit.patch || '#cc3333';
  const pantsColor = unit.pantsColor ?? camo.pantsColor ?? null;
  const headgearLayer = unit.headgearGray
    ? {
        grayImg: readPng(resolvePath(unit.headgearGray)),
        maskImg: unit.headgearMask ? readPng(resolvePath(unit.headgearMask)) : null,
      }
    : null;
  const mode = unit.mode || manifest.defaultMode || 'masked';
  const tplDir = resolvePath(unit.templateDir || manifest.templateDir);

  console.log(`\n[Build] uniform_${code} (mode=${mode})`);

  if (mode === 'masked') {
    const baseGray = readPng(path.join(tplDir, 'base_gray.png'));
    const maskId = readPng(path.join(tplDir, 'mask_id.png'));
    const weapons = unit.weapons || discoverDefaultWeapons(tplDir, 'masked');

    for (const wEntry of weapons) {
      const wSpec = typeof wEntry === 'string' ? { name: wEntry } : wEntry;
      const wName = checkCode(wSpec.name.replace(/^WEAPON_/, ''));
      if (usedWeapons.includes(wName)) throw new Error('Duplicate weapon: ' + wName);
      let weaponLayer = null;

      if (wName !== 'NONE') {
        const gPath = wSpec.gray ? resolvePath(wSpec.gray) : path.join(tplDir, 'weapons', `WEAPON_${wName}_gray.png`);
        const mPath = wSpec.mask ? resolvePath(wSpec.mask) : path.join(tplDir, 'weapons', `WEAPON_${wName}_mask.png`);
        if (!fs.existsSync(gPath)) {
          console.warn(`  ! Missing weapon layer: ${gPath}, skipping WEAPON_${wName}`);
          continue;
        }
        weaponLayer = {
          grayImg: readPng(gPath),
          maskImg: fs.existsSync(mPath) ? readPng(mPath) : null,
        };
      }

      const outImg = redressMasked({
        baseGray,
        maskId,
        headgearLayer,
        weaponLayer,
        camo,
        pantsColor,
        skin,
        webbing,
        boots,
        patch,
        weaponStyle: wSpec.style || AUTO_WEAPON_STYLE[wName] || 'metal_black',
        weaponMetal: wSpec.metal,
        weaponFurniture: wSpec.furniture,
      });
      const fileName = `uniform_game_${code}_WEAPON_${wName}.png`;
      usedWeapons.push(wName);
      writePng(path.join(unitOut, fileName), outImg);
      reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, outImg));
      console.log(`  + ${fileName} (${outImg.width}x${outImg.height})`);
    }
  } else if (mode === 'flat') {
    const nonePath = resolvePath(unit.flatNone) || path.join(tplDir, 'WEAPON_NONE.png');
    const noneImg = readPng(nonePath);
    const helmetMask = unit.helmetMask ? readPng(resolvePath(unit.helmetMask)) : null;
    const dressedNone = redressFlat({
      targetImg: noneImg,
      noneImg,
      isUnarmed: true,
      helmetMask,
      headgearLayer,
      camo,
      pantsColor,
      skin,
      webbing,
      boots,
      patch,
      flatOptions: unit.flatOptions,
    });

    const weapons = unit.weapons || discoverDefaultWeapons(tplDir, 'flat');
    for (const wEntry of weapons) {
      const wSpec = typeof wEntry === 'string' ? { name: wEntry } : wEntry;
      const wName = checkCode(wSpec.name.replace(/^WEAPON_/, ''));
      if (usedWeapons.includes(wName)) throw new Error('Duplicate weapon: ' + wName);
      const effStyle = wSpec.style || AUTO_WEAPON_STYLE[wName] || 'metal_black';
      let outImg;

      if (wName === 'NONE') {
        outImg = dressedNone;
      } else if (wSpec.diffPath) {
        outImg = applyWeaponDiff(dressedNone, readPng(resolvePath(wSpec.diffPath)), {
          camo,
          skin,
          weaponStyle: effStyle,
          weaponMetal: wSpec.metal,
          weaponFurniture: wSpec.furniture,
        });
      } else {
        const wPath = wSpec.path ? resolvePath(wSpec.path) : path.join(tplDir, `WEAPON_${wName}.png`);
        if (!fs.existsSync(wPath)) {
          console.warn(`  ! Missing flat weapon sheet: ${wPath}, skipping WEAPON_${wName}`);
          continue;
        }
        outImg = redressFlat({
          targetImg: readPng(wPath),
          noneImg,
          isUnarmed: false,
          helmetMask,
          headgearLayer,
          camo,
          pantsColor,
          skin,
          webbing,
          boots,
          patch,
          weaponStyle: effStyle,
          weaponMetal: wSpec.metal,
          weaponFurniture: wSpec.furniture,
          flatOptions: { ...unit.flatOptions, splitFurnitureByLum: wSpec.splitFurnitureByLum ?? (wName === 'RIFLE' || wName.startsWith('RIFLE_')) },
        });
      }

      const fileName = `uniform_game_${code}_WEAPON_${wName}.png`;
      usedWeapons.push(wName);
      writePng(path.join(unitOut, fileName), outImg);
      reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, outImg));
      console.log(`  + ${fileName} (${outImg.width}x${outImg.height})`);
    }
  } else {
    throw new Error(`Unknown mode: ${mode} (expected "masked" or "flat")`);
  }

  // Optional: redress side-profile synchronously (Mode B / Mode A), copy, or pack 16-slot profile from individual frames
  const autoProfGray = path.join(tplDir, 'profile_gray.png');
  const autoProfMask = path.join(tplDir, 'profile_mask.png');
  const autoProfFlat = path.join(tplDir, 'uniform_profile.png');

  if (unit.profileCopy) {
    const pImg = readPng(resolvePath(unit.profileCopy));
    const fileName = `uniform_profile_${code}.png`;
    writePng(path.join(unitOut, fileName), pImg);
    reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, pImg));
    console.log(`  + ${fileName} (copied ${pImg.width}x${pImg.height})`);
  } else if (unit.profileSlots) {
    const slotImgs = {};
    for (const [slotIdx, fp] of Object.entries(unit.profileSlots)) {
      slotImgs[slotIdx] = readPng(resolvePath(fp));
    }
    let packed = packProfileStrip(slotImgs, {
      scale: unit.profileScale || 1,
      targetHeight: unit.profileTargetHeight ?? 99,
      footY: unit.profileFootY ?? 107,
      postureScale: unit.profilePostureScale ?? true,
      autoFill: unit.profileAutoFill ?? true,
      defringe: unit.profileDefringe ?? true,
      removeBg: unit.profileRemoveBg ?? true,
      bgTolerance: unit.profileBgTolerance ?? 36,
    });
    if (unit.redressProfile) {
      packed = redressProfileFlat({
        profileImg: packed,
        camo,
        pantsColor,
        skin,
        webbing,
        boots,
        patch,
        flatContrast: unit.flatContrast ?? 0.72,
        keepWeapons: unit.keepProfileWeapons ?? true,
      });
    }
    const fileName = `uniform_profile_${code}.png`;
    writePng(path.join(unitOut, fileName), packed);
    reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, packed));
    console.log(`  + ${fileName} (packed ${packed.width}x${packed.height})`);
  } else if (unit.profileGray || (mode === 'masked' && unit.syncProfile !== false && fs.existsSync(autoProfGray) && fs.existsSync(autoProfMask))) {
    const pGray = readPng(unit.profileGray ? resolvePath(unit.profileGray) : autoProfGray);
    const pMask = readPng(unit.profileMask ? resolvePath(unit.profileMask) : autoProfMask);
    const profOut = redressProfileMasked({
      baseGray: pGray,
      maskId: pMask,
      camo,
      pantsColor,
      skin,
      webbing,
      boots,
      patch,
      weaponStyle: (unit.weapons || []).find((w) => (w.name || w) === 'RIFLE')?.style || 'g3_olive',
    });
    const fileName = `uniform_profile_${code}.png`;
    writePng(path.join(unitOut, fileName), profOut);
    reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, profOut));
    console.log(`  + ${fileName} (synced masked profile ${profOut.width}x${profOut.height})`);
  } else if (unit.profileFlat || (mode === 'flat' && unit.syncProfile !== false && fs.existsSync(autoProfFlat))) {
    const pFlat = readPng(unit.profileFlat ? resolvePath(unit.profileFlat) : autoProfFlat);
    const profOut = redressProfileFlat({
      profileImg: pFlat,
      camo,
      pantsColor,
      skin,
      webbing,
      boots,
      patch,
      flatContrast: unit.flatContrast ?? 0.72,
      keepWeapons: unit.keepProfileWeapons ?? true,
    });
    const fileName = `uniform_profile_${code}.png`;
    writePng(path.join(unitOut, fileName), profOut);
    reports.push(auditSpriteImage(`${paths.dir}/${fileName}`, profOut));
    console.log(`  + ${fileName} (synced flat profile ${profOut.width}x${profOut.height})`);
  }

  if (paths.squad && (unit.emitSquadXml ?? manifest.emitSquadXml)) {
    if (!usedWeapons.some(w => w.toUpperCase() !== 'NONE')) {
      console.warn('Skipped squad draft: no armed sheets');
      continue;
    }
    const infDir = path.dirname(path.join(outRoot, paths.squad));
    fs.mkdirSync(infDir, { recursive: true });
    const xmlName = path.basename(paths.squad);
    const xml = generateSquadXml({
      code,
      longName: unit.longName,
      shortName: unit.shortName,
      nationality: unit.nationality,
      quality: unit.quality,
      weapons: usedWeapons,
    });
    fs.writeFileSync(path.join(infDir, xmlName), xml, 'utf8');
    console.log(`  + Data/Infantry/${xmlName}`);
  }
}

const report = summarizeReports(reports);
console.log(`\n=== Build Audit Summary ===`);
console.log(`Total PNGs: ${report.total} | Errors: ${report.errors} | Warnings: ${report.warnings} | Duplicate Groups: ${report.duplicateGroups.length}`);
if (report.errors > 0 || report.warnings > 0) {
  for (const r of report.reports) {
    for (const i of r.issues) console.log(`  [${i.level.toUpperCase()}] ${r.name}: ${i.msg}`);
  }
}

if (!report.total || report.errors) process.exitCode = 1;
