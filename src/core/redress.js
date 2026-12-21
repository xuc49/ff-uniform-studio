import { checkGameSheet } from './project.js';
// Dual-Pipeline Infantry Top-Down Redress Engine
// Pipeline A ("flat"): Automatic HSV + luminance + weapon-diff segmentation on any standard flat 6x5 sheet
// Pipeline B ("masked"): Lossless Blender/3D pipeline using base_gray.png + mask_id.png + optional weapon layers
// Resolution-independent: supports 1x (384x320), 2x (768x640), 4x (1536x1280) automatically!

import { clamp, hexToRgb, rgbToHsv, luminance } from './color.js';
import { createCamoSampler } from './camo.js';

export const WEAPON_STYLES = {
  metal_black: {
    nameZh: '哑光纯黑/枪灰',
    nameEn: 'Matte Black / Gunmetal',
    metal: '#2c3035',
    furniture: '#262a2e',
  },
  g3_olive: {
    nameZh: '橄榄绿护木 + 枪铁',
    nameEn: 'Olive Polymer + Gunmetal',
    metal: '#2c3035',
    furniture: '#525c34',
  },
  ak_wood: {
    nameZh: '红棕木托 + 暗钢',
    nameEn: 'Reddish Wood + Dark Steel',
    metal: '#2c2f34',
    furniture: '#8c4b26',
  },
  tan_fde: {
    nameZh: '沙色战术护木 + 暗钢',
    nameEn: 'Flat Dark Earth + Gunmetal',
    metal: '#2d3034',
    furniture: '#8e7b56',
  },
  rpg_olive: {
    nameZh: '军绿发射筒 + 木质护热板',
    nameEn: 'Olive Launcher + Wood Shield',
    metal: '#485235',
    furniture: '#7d4c2a',
  },
};

/**
 * Standard Color-ID palette for Pipeline B (Blender lossless mask_id.png)
 * Exact pure colors recommended; generous Euclidean tolerance handles minor anti-aliasing.
 */
export const MASK_ID_COLORS = {
  cloth:            [255, 0,   0],   // #FF0000 - Uniform jacket / tunic
  pants:            [0,   128, 255], // #0080FF - Uniform trousers / pants (independent or inherits camo)
  helmet:           [0,   255, 0],   // #00FF00 - Helmet / headgear cover
  webbing:          [0,   0,   255], // #0000FF - Vest, H-harness, belt, pouches
  skin:             [255, 255, 0],   // #FFFF00 - Face, neck, hands
  boots:            [0,   255, 255], // #00FFFF - Boots, dark gloves
  blood:            [255, 0,   255], // #FF00FF - Death blood splatters (Row 0)
  weapon_metal:     [255, 255, 255], // #FFFFFF - Gun receiver, barrel, magazine
  weapon_furniture: [255, 128, 0],   // #FF8000 - Stock, handguard (wood/olive/black)
  patch:            [128, 0,   255], // #8000FF - Shoulder patch / insignia / armband
};

const MASK_ENTRIES = Object.entries(MASK_ID_COLORS);
export const ZONES = ['', ...Object.keys(MASK_ID_COLORS)];
const ZONE_IDS = new Map(ZONES.map((name, i) => [name, i]));

// A zero in the edit plane restores automatic classification. Neither layer
// mutates the source image or the artist's underlying ID mask.
function correctedZone(cfg, pixel, automatic) {
  if (cfg.zoneMap) cfg.zoneMap[pixel] = ZONE_IDS.get(automatic) || 0;
  return ZONES[cfg.edits?.[pixel]] || automatic;
}

export function classifyMaskIdPixel(r, g, b, a) {
  if (a < 8) return 'empty';
  let best = 'cloth';
  let bestD = Infinity;
  for (let i = 0; i < MASK_ENTRIES.length; i++) {
    const [zone, ref] = MASK_ENTRIES[i];
    const d = (r - ref[0]) ** 2 + (g - ref[1]) ** 2 + (b - ref[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = zone;
    }
  }
  return best;
}

/**
 * Compute per-cell centroid of opaque soldier pixels (supports any 6x5 grid scale!)
 */
export function computeCellCentroids(img, cols = 6, rows = 5) {
  const cellW = Math.floor(img.width / cols);
  const cellH = Math.floor(img.height / rows);
  const cents = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sx = 0;
      let sy = 0;
      let cnt = 0;
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const i = ((r * cellH + dy) * img.width + (c * cellW + dx)) * 4;
          if (img.data[i + 3] > 120) {
            sx += dx;
            sy += dy;
            cnt++;
          }
        }
      }
      cents.push(cnt ? [sx / cnt, sy / cnt] : [cellW / 2, cellH / 2]);
    }
  }
  return cents;
}

/**
 * Shared pixel shader for both Mode A and Mode B
 */
function shadeZone({ zone, lum, medLum, origR, origG, origB, lx, ly, camoSample, palette }) {
  const scaleFactor = palette.scaleFactor || 1;
  const gamma = palette.shadingGamma ?? 0.88;
  const shadowFloor = palette.shadowFloor ?? 0.45;
  switch (zone) {
    case 'blood': {
      // If Mode B grayscale blood (low saturation), tint crimson; if Mode A already crimson, keep untouched!
      const [, sat] = rgbToHsv(origR, origG, origB);
      if (sat > 0.35 && origR > origG + 12) return [origR, origG, origB];
      const bRel = clamp(lum / 0.45, 0.35, 1.35);
      return [clamp(185 * bRel), clamp(18 * bRel), clamp(16 * bRel)];
    }
    case 'boots': {
      const k = clamp(lum / Math.max(0.16, medLum * 0.65), 0.38, 1.35);
      return [
        clamp(palette.boots[0] * k),
        clamp(palette.boots[1] * k),
        clamp(palette.boots[2] * k),
      ];
    }
    case 'skin': {
      const sRel = clamp(lum / 0.54, 0.56, 1.26);
      return [
        clamp(palette.skin[0] * sRel),
        clamp(palette.skin[1] * sRel),
        clamp(palette.skin[2] * sRel),
      ];
    }
    case 'webbing': {
      const wRel = clamp(lum / Math.max(0.20, medLum * 0.78), 0.58, 1.30);
      return [
        clamp(palette.webbing[0] * wRel),
        clamp(palette.webbing[1] * wRel),
        clamp(palette.webbing[2] * wRel),
      ];
    }
    case 'patch': {
      const pRel = clamp(lum / Math.max(0.24, medLum), 0.60, 1.25);
      return [
        clamp(palette.patch[0] * pRel),
        clamp(palette.patch[1] * pRel),
        clamp(palette.patch[2] * pRel),
      ];
    }
    case 'weapon_metal': {
      const mRel = clamp(lum / 0.25, 0.50, 1.55);
      return [
        clamp(palette.weaponMetal[0] * mRel),
        clamp(palette.weaponMetal[1] * mRel),
        clamp(palette.weaponMetal[2] * mRel),
      ];
    }
    case 'weapon_furniture': {
      const fRel = clamp(lum / 0.28, 0.55, 1.42);
      return [
        clamp(palette.weaponFurniture[0] * fRel),
        clamp(palette.weaponFurniture[1] * fRel),
        clamp(palette.weaponFurniture[2] * fRel),
      ];
    }
    case 'helmet': {
      const camo = camoSample(lx / scaleFactor, ly / scaleFactor, true);
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.14), gamma), shadowFloor, 1.38);
      return [clamp(camo[0] * lRel), clamp(camo[1] * lRel), clamp(camo[2] * lRel)];
    }
    case 'pants': {
      const base = palette.pantsColor || camoSample(lx / scaleFactor, ly / scaleFactor, false);
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.14), gamma), shadowFloor, 1.36);
      return [clamp(base[0] * lRel), clamp(base[1] * lRel), clamp(base[2] * lRel)];
    }
    case 'cloth':
    default: {
      const camo = camoSample(lx / scaleFactor, ly / scaleFactor, false);
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.14), gamma), shadowFloor, 1.36);
      return [clamp(camo[0] * lRel), clamp(camo[1] * lRel), clamp(camo[2] * lRel)];
    }
  }
}

function buildPalette(cfg = {}, scaleFactor = 1, isFlat = false) {
  const wStyle = WEAPON_STYLES[cfg.weaponStyle] || WEAPON_STYLES.metal_black;
  const flatContrast = clamp(cfg.flatContrast ?? 0.72, 0.35, 1.15);
  return {
    webbing: hexToRgb(cfg.webbing || '#6e6040'),
    boots: hexToRgb(cfg.boots || '#242528'),
    skin: hexToRgb(cfg.skin || '#a87452'),
    patch: hexToRgb(cfg.patch || '#cc3333'),
    pantsColor: cfg.pantsColor ? hexToRgb(cfg.pantsColor) : null,
    weaponMetal: hexToRgb(cfg.weaponMetal || wStyle.metal),
    weaponFurniture: hexToRgb(cfg.weaponFurniture || wStyle.furniture),
    scaleFactor,
    shadingGamma: isFlat ? flatContrast : 0.88,
    shadowFloor: isFlat ? clamp(0.68 - flatContrast * 0.25, 0.40, 0.62) : 0.45,
  };
}

/**
 * Estimate head/helmet center (hx, hy) and radius for Mode A flat templates across ALL 5 rows!
 * Uses dense central-column cloth/skin scanning so Row 0..3 prone/fallen/crawling heads are found accurately.
 */
function detectFlatHeadAnchor(refImg, r, c, cellW, cellH, cx, cy, scaleFactor) {
  const w = refImg.width;
  if (r === 4) {
    return { hx: cx, hy: cy - 0.5 * scaleFactor, rad: 5.6 * scaleFactor };
  }
  // Scan narrow central strip around cx to find the topmost dense body/helmet pixels (ignores outstretched hands/arms)
  const halfBand = Math.max(3, Math.round(3.6 * scaleFactor));
  let topY = -1;
  for (let dy = 0; dy < cellH; dy++) {
    let solidCnt = 0;
    for (let dx = Math.max(0, Math.round(cx - halfBand)); dx <= Math.min(cellW - 1, Math.round(cx + halfBand)); dx++) {
      const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
      const a = refImg.data[idx + 3];
      if (a < 140) continue;
      // Ignore red blood splatter in Row 0
      const R = refImg.data[idx], G = refImg.data[idx + 1], B = refImg.data[idx + 2];
      const [h, s] = rgbToHsv(R, G, B);
      if (r === 0 && (h < 20 || h > 335) && s > 0.36 && R - G > 14) continue;
      solidCnt++;
    }
    if (solidCnt >= Math.max(2, Math.round(2.5 * scaleFactor))) {
      topY = dy;
      break;
    }
  }
  if (topY < 0) return { hx: cx, hy: cy - 6 * scaleFactor, rad: 4.8 * scaleFactor };
  // Helmet center sits ~4.5*s below topmost head edge; radius ~4.8*s
  const headOffset = r === 3 ? (4.4 - (c / 5) * 0.4) * scaleFactor : 4.5 * scaleFactor;
  return { hx: cx, hy: topY + headOffset, rad: 4.9 * scaleFactor };
}

/**
 * Shared overlay compositor for optional headgear / weapon layers (Mode A & Mode B)
 */
function compositeMaskedOverlay({ cfg, overlay, dest, w, h, cols, rows, cents, camoSample, palette, defaultZone = 'weapon_metal', medLum = 0.50 }) {
  if (!overlay || !overlay.grayImg) return;
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const { grayImg, maskImg } = overlay;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [cx, cy] = cents[r * cols + c];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const A = grayImg.data[idx + 3];
          if (A === 0) continue;
          const R = grayImg.data[idx], G = grayImg.data[idx + 1], B = grayImg.data[idx + 2];
          const lum = luminance(R, G, B);
          let zone = defaultZone;
          if (maskImg && maskImg.data[idx + 3] >= 8) {
            zone = classifyMaskIdPixel(maskImg.data[idx], maskImg.data[idx + 1], maskImg.data[idx + 2], maskImg.data[idx + 3]);
          }
          zone = correctedZone(cfg, idx / 4, zone);
          const [nr, ng, nb] = shadeZone({
            zone,
            lum,
            medLum,
            origR: R,
            origG: G,
            origB: B,
            lx: dx - cx,
            ly: dy - cy,
            camoSample,
            palette,
          });
          if (A === 255 || dest[idx + 3] === 0) {
            dest[idx] = nr | 0;
            dest[idx + 1] = ng | 0;
            dest[idx + 2] = nb | 0;
            dest[idx + 3] = A;
          } else {
            const af = A / 255;
            const ia = 1 - af;
            dest[idx] = (nr * af + dest[idx] * ia) | 0;
            dest[idx + 1] = (ng * af + dest[idx + 1] * ia) | 0;
            dest[idx + 2] = (nb * af + dest[idx + 2] * ia) | 0;
            dest[idx + 3] = clamp(A + dest[idx + 3] * ia) | 0;
          }
        }
      }
    }
  }
}

/**
 * Automatic semantic pixel classifier for Mode A (Flat Template)
 */
function classifyFlatPixel(r, g, b, a, isWeaponDiff, row, opts = {}) {
  if (a === 0) return 'empty';
  const [h, s, v] = rgbToHsv(r, g, b);
  const effBootThresh = opts.effBootThresh ?? opts.bootThresh ?? 0.205;
  const effWebMax = opts.effWebMax ?? 0.29;

  // 1. Blood (Row 0 death splatters)
  if (row === 0 && (h < 20 || h > 335) && s > 0.36 && r > 32 && r - g > 14) {
    return 'blood';
  }
  // 2. Weapon diff pixels (diffed against WEAPON_NONE)
  if (isWeaponDiff) {
    if (h >= 5 && h <= 31 && s >= 0.16 && v >= 0.27 && r - b >= 12 && r - g >= 7) return 'skin';
    if (h >= 12 && h <= 42 && s >= 0.28 && v >= 0.16 && v <= 0.62) return 'weapon_furniture';
    if (v < 0.45 && s < 0.26) {
      // Mid-luminance parts on rifle body can map to furniture if requested
      if (opts.splitFurnitureByLum && v > 0.19 && v < 0.36) return 'weapon_furniture';
      return 'weapon_metal';
    }
    // Moved uniform sleeve
    if (s < 0.34 && v >= 0.22) return 'cloth';
    return 'weapon_metal';
  }
  // 3. Skin (expanded shadow tolerance for Row 1 supine faces & hands while strictly excluding h>31 khaki)
  const skinMinS = row === 1 ? 0.13 : 0.16;
  const skinMinV = row === 1 ? 0.24 : 0.28;
  if (h >= 5 && h <= 31 && s >= skinMinS && v >= skinMinV && r - b >= 12 && r - g >= 7) {
    return 'skin';
  }
  // 4. Black boots / deep outlines (adaptive to dark templates + torso-fold protection!)
  if (v < effBootThresh && s < 0.35 && !(opts.inTorsoCore && v > 0.08)) {
    return 'boots';
  }
  // 5. Webbing / straps / dark pouches (adaptive to cell median luminance)
  if (v >= effBootThresh && v < effWebMax && s >= 0.14 && s < 0.48 && h >= 22 && h <= 65) {
    return 'webbing';
  }
  return 'cloth';
}

/**
 * PIPELINE A: Redress a traditional flat 6x5 sprite sheet (e.g. 384x320 or HD multiple)
 * @param {object} params
 *   - targetImg: { width, height, data: Uint8Array } (the sheet to redress, e.g. NONE / RIFLE / LMG)
 *   - noneImg: { width, height, data: Uint8Array } (matching WEAPON_NONE sheet for surgical weapon diff; optional if target is NONE)
 *   - isUnarmed?: boolean
 *   - camo: camo config object (for createCamoSampler)
 *   - webbing, boots, skin, patch, weaponStyle, weaponMetal, weaponFurniture
 *   - flatOptions?: { bootThresh, splitFurnitureByLum }
 */
export function redressFlat({ targetImg, noneImg, isUnarmed = false, helmetMask = null, headgearLayer = null, camo = {}, ...cfg }) {
  checkGameSheet(targetImg, noneImg, helmetMask, headgearLayer?.grayImg, headgearLayer?.maskImg);
  const cols = 6;
  const rows = 5;
  const w = targetImg.width;
  const h = targetImg.height;
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const scaleFactor = cellW / 64;

  const out = new Uint8Array(targetImg.data.length);
  const refImg = noneImg || targetImg;
  const cents = computeCellCentroids(refImg, cols, rows);
  const camoSample = createCamoSampler(camo);
  const palette = buildPalette(cfg, scaleFactor, true);
  const flatOpts = cfg.flatOptions || {};
  const baseBootThresh = flatOpts.bootThresh ?? 0.205;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [cx, cy] = cents[r * cols + c];
      const headAnchor = detectFlatHeadAnchor(refImg, r, c, cellW, cellH, cx, cy, scaleFactor);
      const wMask = new Uint8Array(cellW * cellH);

      if (!isUnarmed && noneImg && noneImg !== targetImg) {
        for (let dy = 0; dy < cellH; dy++) {
          for (let dx = 0; dx < cellW; dx++) {
            const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
            const aN = noneImg.data[idx + 3];
            const aW = targetImg.data[idx + 3];
            if (aW > 12 && aN <= 12) {
              wMask[dy * cellW + dx] = 1;
            } else if (aW > 12 && aN > 12) {
              const dr =
                Math.abs(targetImg.data[idx] - noneImg.data[idx]) +
                Math.abs(targetImg.data[idx + 1] - noneImg.data[idx + 1]) +
                Math.abs(targetImg.data[idx + 2] - noneImg.data[idx + 2]);
              if (dr > 36) wMask[dy * cellW + dx] = 1;
            }
          }
        }
      }

      // First pass: estimate raw body HSV-V median & lowest opaque Y (feet position)
      const bodyVs = [];
      let cellMaxY = 0;
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          if (targetImg.data[idx + 3] > 80 && dy > cellMaxY) cellMaxY = dy;
          if (wMask[dy * cellW + dx] === 1) continue;
          if (targetImg.data[idx + 3] < 180) continue;
          const R = targetImg.data[idx], G = targetImg.data[idx + 1], B = targetImg.data[idx + 2];
          const [hh, ss, vv] = rgbToHsv(R, G, B);
          if (r === 0 && (hh < 20 || hh > 335) && ss > 0.36 && R - G > 14) continue;
          bodyVs.push(vv);
        }
      }
      bodyVs.sort((a, b) => a - b);
      const cellMedV = bodyVs.length ? bodyVs[bodyVs.length >> 1] : 0.36;
      const bootRatio = r === 4 ? 0.46 : 0.52;
      const effBootThresh = Math.min(baseBootThresh, Math.max(0.075, cellMedV * bootRatio));
      const effWebMax = Math.min(0.28, Math.max(effBootThresh + 0.03, cellMedV * 0.74));
      const cellFlatOpts = { ...flatOpts, effBootThresh, effWebMax };

      // Per-cell median cloth luminance
      const clothLums = [];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const a = targetImg.data[idx + 3];
          if (a < 180) continue;
          const inTorsoCore = r < 4 && dy < cellMaxY - 5.5 * scaleFactor;
          const zone = classifyFlatPixel(
            targetImg.data[idx],
            targetImg.data[idx + 1],
            targetImg.data[idx + 2],
            a,
            wMask[dy * cellW + dx] === 1,
            r,
            { ...cellFlatOpts, inTorsoCore }
          );
          if (zone === 'cloth') {
            clothLums.push(luminance(targetImg.data[idx], targetImg.data[idx + 1], targetImg.data[idx + 2]));
          }
        }
      }
      clothLums.sort((a, b) => a - b);
      const medLum = clothLums.length ? clothLums[clothLums.length >> 1] : Math.max(0.16, cellMedV * 0.85);

      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const R = targetImg.data[idx];
          const G = targetImg.data[idx + 1];
          const B = targetImg.data[idx + 2];
          const A = targetImg.data[idx + 3];
          if (A === 0) continue;

          const isW = wMask[dy * cellW + dx] === 1;
          const inTorsoCore = r < 4 && dy < cellMaxY - 5.5 * scaleFactor;
          let zone = classifyFlatPixel(R, G, B, A, isW, r, { ...cellFlatOpts, inTorsoCore });
          const lx = dx - cx;
          const ly = dy - cy;
          // Helmet detection across ALL 5 rows (explicit optional helmetMask OR adaptive head anchor)
          if (zone === 'cloth') {
            if (helmetMask && helmetMask.width === w && helmetMask.height === h) {
              if (helmetMask.data[idx + 3] > 60 && helmetMask.data[idx + 1] > 140) zone = 'helmet';
            } else if (Math.hypot(dx - headAnchor.hx, dy - headAnchor.hy) < headAnchor.rad) {
              zone = 'helmet';
            } else if (palette.pantsColor && r < 4 && dy > cy + 3.5 * scaleFactor) {
              // Lower legs in prone/fallen/surrender rows support pantsColor override in Mode A too
              zone = 'pants';
            }
          }
          if (!headgearLayer?.grayImg?.data[idx + 3]) zone = correctedZone(cfg, idx / 4, zone);
          const lum = luminance(R, G, B);
          const [nr, ng, nb] = shadeZone({
            zone,
            lum,
            medLum,
            origR: R,
            origG: G,
            origB: B,
            lx,
            ly,
            camoSample,
            palette,
          });
          out[idx] = nr | 0;
          out[idx + 1] = ng | 0;
          out[idx + 2] = nb | 0;
          out[idx + 3] = A;
        }
      }
    }
  }
  if (headgearLayer && headgearLayer.grayImg) {
    compositeMaskedOverlay({
      cfg, overlay: headgearLayer,
      dest: out,
      w,
      h,
      cols,
      rows,
      cents,
      camoSample,
      palette,
      defaultZone: 'helmet',
      medLum: 0.52,
    });
  }
  return { width: w, height: h, data: out };
}

/**
 * PIPELINE B: Lossless Blender / 3D Rendered Mode
 * Takes exact base_gray.png (3D shaded grayscale RGBA) + mask_id.png (pure Color-ID zones)
 * + optional headgearLayer ({ grayImg, maskImg? }) + optional weaponLayer ({ grayImg, maskImg? })!
 */
export function redressMasked({ baseGray, maskId, headgearLayer = null, weaponLayer = null, camo = {}, ...cfg }) {
  checkGameSheet(baseGray, maskId, weaponLayer?.grayImg, weaponLayer?.maskImg, headgearLayer?.grayImg, headgearLayer?.maskImg);
  const cols = 6;
  const rows = 5;
  const w = baseGray.width;
  const h = baseGray.height;
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const scaleFactor = cellW / 64;

  if (maskId.width !== w || maskId.height !== h) {
    throw new Error(`mask_id size (${maskId.width}x${maskId.height}) must match base_gray (${w}x${h})`);
  }

  const out = new Uint8Array(w * h * 4);
  const cents = computeCellCentroids(baseGray, cols, rows);
  const camoSample = createCamoSampler(camo);
  const palette = buildPalette(cfg, scaleFactor);

  const renderLayer = (grayImg, idImg, dest, isOverlay) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const [cx, cy] = cents[r * cols + c];

        // Compute median cloth luminance (or neutral 0.50 for pure grayscale renders)
        let medLum = 0.50;
        if (!isOverlay && idImg) {
          const lums = [];
          for (let dy = 0; dy < cellH; dy++) {
            for (let dx = 0; dx < cellW; dx++) {
              const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
              if (grayImg.data[idx + 3] < 180) continue;
              const z = classifyMaskIdPixel(idImg.data[idx], idImg.data[idx + 1], idImg.data[idx + 2], idImg.data[idx + 3]);
              if (z === 'cloth') {
                lums.push(luminance(grayImg.data[idx], grayImg.data[idx + 1], grayImg.data[idx + 2]));
              }
            }
          }
          lums.sort((a, b) => a - b);
          if (lums.length) medLum = lums[lums.length >> 1];
        }

        for (let dy = 0; dy < cellH; dy++) {
          for (let dx = 0; dx < cellW; dx++) {
            const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
            const A = grayImg.data[idx + 3];
            if (A === 0) continue;

            const R = grayImg.data[idx];
            const G = grayImg.data[idx + 1];
            const B = grayImg.data[idx + 2];
            const lum = luminance(R, G, B);
            let zone = isOverlay ? 'weapon_metal' : 'cloth';
            if (idImg && idImg.data[idx + 3] >= 8) {
              zone = classifyMaskIdPixel(idImg.data[idx], idImg.data[idx + 1], idImg.data[idx + 2], idImg.data[idx + 3]);
            }

            // Only paint the foremost layer at a pixel.
            const covers = !isOverlay && (weaponLayer?.grayImg?.data[idx + 3] || headgearLayer?.grayImg?.data[idx + 3]);
            if (!covers) zone = correctedZone(cfg, idx / 4, zone);
            const [nr, ng, nb] = shadeZone({
              zone,
              lum,
              medLum,
              origR: R,
              origG: G,
              origB: B,
              lx: dx - cx,
              ly: dy - cy,
              camoSample,
              palette,
            });

            if (!isOverlay || A === 255 || dest[idx + 3] === 0) {
              dest[idx] = nr | 0;
              dest[idx + 1] = ng | 0;
              dest[idx + 2] = nb | 0;
              dest[idx + 3] = A;
            } else {
              const af = A / 255;
              const ia = 1 - af;
              dest[idx] = (nr * af + dest[idx] * ia) | 0;
              dest[idx + 1] = (ng * af + dest[idx + 1] * ia) | 0;
              dest[idx + 2] = (nb * af + dest[idx + 2] * ia) | 0;
              dest[idx + 3] = clamp(A + dest[idx + 3] * ia) | 0;
            }
          }
        }
      }
    }
  };

  renderLayer(baseGray, maskId, out, false);

  if (headgearLayer && headgearLayer.grayImg) {
    compositeMaskedOverlay({
      cfg, overlay: headgearLayer,
      dest: out,
      w,
      h,
      cols,
      rows,
      cents,
      camoSample,
      palette,
      defaultZone: 'helmet',
      medLum: 0.52,
    });
  }

  if (weaponLayer && weaponLayer.grayImg) {
    renderLayer(weaponLayer.grayImg, weaponLayer.maskImg || null, out, true);
  }

  return { width: w, height: h, data: out };
}

function detectProfileGrid(w, h) {
  if (w === 1024 && h === 220) return { cols: 16, rows: 2 };
  if (w % 16 === 0 && Math.abs((w / 16) / (h / 110) - 64) < 1) return { cols: 16, rows: 1 };
  if (w % 7 === 0 && Math.abs((w / 7) / (h / 110) - 64) < 1) return { cols: 7, rows: 1 };
  return { cols: 1, rows: 1 };
}

/**
 * PIPELINE B (SIDE-PROFILE): Lossless Color-ID redress for 16-slot (1024x110 / 2x / 4x),
 * 7-slot inside_vehicle (448x110), or 1-slot (64x110) side-profile templates!
 */
export function redressProfileMasked({ baseGray, maskId, camo = {}, ...cfg }) {
  const w = baseGray.width;
  const h = baseGray.height;
  if (maskId.width !== w || maskId.height !== h) {
    throw new Error(`profile mask_id (${maskId.width}x${maskId.height}) must match profile base_gray (${w}x${h})`);
  }
  const { cols, rows } = detectProfileGrid(w, h);
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const scaleFactor = (cellH / 110) * 1.45; // side-view blotch scale matched visually to top-down

  const out = new Uint8Array(w * h * 4);
  const cents = computeCellCentroids(baseGray, cols, rows);
  const camoSample = createCamoSampler(camo);
  const palette = buildPalette(cfg, scaleFactor, false);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [cx, cy] = cents[r * cols + c];
      const lums = [];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          if (baseGray.data[idx + 3] < 180) continue;
          const z = classifyMaskIdPixel(maskId.data[idx], maskId.data[idx + 1], maskId.data[idx + 2], maskId.data[idx + 3]);
          if (z === 'cloth' || z === 'pants') {
            lums.push(luminance(baseGray.data[idx], baseGray.data[idx + 1], baseGray.data[idx + 2]));
          }
        }
      }
      lums.sort((a, b) => a - b);
      const medLum = lums.length ? lums[lums.length >> 1] : 0.50;

      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const A = baseGray.data[idx + 3];
          if (A === 0) continue;
          const R = baseGray.data[idx], G = baseGray.data[idx + 1], B = baseGray.data[idx + 2];
          const lum = luminance(R, G, B);
          const zone = classifyMaskIdPixel(maskId.data[idx], maskId.data[idx + 1], maskId.data[idx + 2], maskId.data[idx + 3]);
          const [nr, ng, nb] = shadeZone({
            zone,
            lum,
            medLum,
            origR: R,
            origG: G,
            origB: B,
            lx: dx - cx,
            ly: dy - cy,
            camoSample,
            palette,
          });
          out[idx] = nr | 0;
          out[idx + 1] = ng | 0;
          out[idx + 2] = nb | 0;
          out[idx + 3] = A;
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * PIPELINE A (SIDE-PROFILE): Automatic camo, jacket/pants split, helmet, webbing, skin & boot redress
 * for ANY existing flat 16-slot uniform_profile.png (1024x110 / 2x / 4x / 1024x220 / 64x110)!
 * Uses Col-0 surgical pose diff (when available) + anatomical & HSV segmentation.
 */
export function redressProfileFlat({ profileImg, camo = {}, keepWeapons = true, ...cfg }) {
  const w = profileImg.width;
  const h = profileImg.height;
  const { cols, rows } = detectProfileGrid(w, h);
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const pixScale = cellH / 110;
  const camoScaleFactor = pixScale * 1.45;

  const out = new Uint8Array(profileImg.data.length);
  const cents = computeCellCentroids(profileImg, cols, rows);
  const camoSample = createCamoSampler(camo);
  const palette = buildPalette(cfg, camoScaleFactor, true);

  // Measure Col 0 (WEAPON_NONE) bounding box for surgical weapon diff on standing slots 1..11
  let col0MinY = cellH, col0MaxY = -1, col0Vis = 0;
  if (cols === 16) {
    for (let dy = 0; dy < cellH; dy++) {
      for (let dx = 0; dx < cellW; dx++) {
        if (profileImg.data[(dy * w + dx) * 4 + 3] > 24) {
          col0Vis++;
          if (dy < col0MinY) col0MinY = dy;
          if (dy > col0MaxY) col0MaxY = dy;
        }
      }
    }
  }
  const col0Bh = col0MaxY >= col0MinY ? col0MaxY - col0MinY + 1 : 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let minX = cellW, maxX = -1, minY = cellH, maxY = -1, vis = 0;
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const a = profileImg.data[((r * cellH + dy) * w + (c * cellW + dx)) * 4 + 3];
          if (a > 24) {
            vis++;
            if (dx < minX) minX = dx;
            if (dx > maxX) maxX = dx;
            if (dy < minY) minY = dy;
            if (dy > maxY) maxY = dy;
          }
        }
      }
      if (vis < 20) continue;
      const bh = maxY - minY + 1;
      const [cx, cy] = cents[r * cols + c];
      const canDiffCol0 = cols === 16 && r === 0 && c >= 1 && c <= 11 && col0Vis >= 40 && Math.abs(bh - col0Bh) <= 9 * pixScale;

      // Estimate head horizontal center in upper 20% (ignoring thin vertical rifle barrels)
      let hxSum = 0, hxCnt = 0;
      for (let dy = minY; dy <= Math.min(maxY, Math.round(minY + bh * 0.20)); dy++) {
        for (let dx = minX; dx <= maxX; dx++) {
          if (Math.abs(dx - cx) > 16 * pixScale) continue;
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          if (profileImg.data[idx + 3] > 140) { hxSum += dx; hxCnt++; }
        }
      }
      const headCx = hxCnt ? hxSum / hxCnt : cx;

      // Weapon mask + body median luminance pass
      const wMask = new Uint8Array(cellW * cellH);
      const bodyVs = [];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const A = profileImg.data[idx + 3];
          if (A === 0) continue;
          const R = profileImg.data[idx], G = profileImg.data[idx + 1], B = profileImg.data[idx + 2];
          const [hh, ss, vv] = rgbToHsv(R, G, B);
          const relY = (dy - minY) / Math.max(1, bh);
          const isSkinLike = hh >= 5 && hh <= 31 && ss >= 0.15 && vv >= 0.26 && R - B >= 12 && R - G >= 7 && relY < 0.68;
          const inHeadDome = relY <= 0.22 && Math.abs(dx - headCx) <= 13 * pixScale;

          let isWeap = false;
          if (!isSkinLike && !(cols === 16 && r === 0 && c === 0)) {
            // 1. Achromatic dark gunmetal / steel (barrels, receivers, RPG tubes, scopes, bipods)
            const isGunmetal = ss < 0.135 && vv < 0.44 && relY > 0.12 && relY < 0.72 && !inHeadDome;
            // 2. Rich reddish-brown wooden gunstocks (distinct from skin & olive/khaki cloth)
            const isWoodStock = hh >= 13 && hh <= 34 && ss >= 0.35 && vv >= 0.15 && vv <= 0.54 && relY > 0.18 && relY < 0.65;
            // 3. Protruding barrels/launchers sticking into Col-0 empty space outside body & head dome
            let isProtrudingWeapon = false;
            if (canDiffCol0 && !inHeadDome && relY < 0.56) {
              const a0 = profileImg.data[(dy * w + dx) * 4 + 3];
              if (A > 18 && a0 <= 14 && (dx > headCx + 11 * pixScale || dx < headCx - 13 * pixScale || relY < 0.16)) {
                isProtrudingWeapon = true;
              }
            } else if (!canDiffCol0 && !inHeadDome && relY < 0.58) {
              if (dx > cx + 14 * pixScale || dx < cx - 14 * pixScale) isProtrudingWeapon = true;
            }
            if (isGunmetal || isWoodStock || isProtrudingWeapon) isWeap = true;
          }

          if (isWeap) {
            wMask[dy * cellW + dx] = 1;
          } else if (A >= 160 && !isSkinLike && dy < maxY - bh * 0.15) {
            bodyVs.push(vv);
          }
        }
      }

      bodyVs.sort((a, b) => a - b);
      const colMedV = bodyVs.length ? bodyVs[bodyVs.length >> 1] : 0.36;
      const effBootThresh = Math.min(0.20, Math.max(0.085, colMedV * 0.54));

      // Cloth median luminance
      const clothLums = [];
      for (let dy = minY; dy <= maxY; dy++) {
        for (let dx = minX; dx <= maxX; dx++) {
          if (wMask[dy * cellW + dx]) continue;
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          if (profileImg.data[idx + 3] < 180) continue;
          if (dy >= maxY - bh * 0.15) continue;
          const R = profileImg.data[idx], G = profileImg.data[idx + 1], B = profileImg.data[idx + 2];
          const [hh, ss, vv] = rgbToHsv(R, G, B);
          if (hh >= 5 && hh <= 31 && ss >= 0.15 && vv >= 0.26 && R - B >= 12 && R - G >= 7) continue;
          if (vv < effBootThresh) continue;
          clothLums.push(luminance(R, G, B));
        }
      }
      clothLums.sort((a, b) => a - b);
      const medLum = clothLums.length ? clothLums[clothLums.length >> 1] : Math.max(0.18, colMedV * 0.85);

      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const A = profileImg.data[idx + 3];
          if (A === 0) continue;
          const R = profileImg.data[idx], G = profileImg.data[idx + 1], B = profileImg.data[idx + 2];

          if (wMask[dy * cellW + dx] === 1) {
            if (keepWeapons) {
              out[idx] = R; out[idx + 1] = G; out[idx + 2] = B; out[idx + 3] = A;
              continue;
            }
            const [hh, ss, vv] = rgbToHsv(R, G, B);
            const wz = (hh >= 12 && hh <= 42 && ss >= 0.26 && vv >= 0.16 && vv <= 0.65) ? 'weapon_furniture' : 'weapon_metal';
            const [nr, ng, nb] = shadeZone({
              zone: wz,
              lum: luminance(R, G, B),
              medLum,
              origR: R, origG: G, origB: B,
              lx: dx - cx, ly: dy - cy,
              camoSample, palette,
            });
            out[idx] = nr | 0; out[idx + 1] = ng | 0; out[idx + 2] = nb | 0; out[idx + 3] = A;
            continue;
          }

          const [hh, ss, vv] = rgbToHsv(R, G, B);
          const relY = (dy - minY) / Math.max(1, bh);
          let zone = 'cloth';

          if (hh >= 5 && hh <= 31 && ss >= 0.15 && vv >= 0.26 && R - B >= 12 && R - G >= 7 && relY < 0.68) {
            zone = 'skin';
          } else if (relY >= 0.855 || (relY >= 0.78 && vv < Math.max(0.22, colMedV * 0.66) && ss < 0.36)) {
            zone = 'boots';
          } else if (relY <= 0.175 && Math.abs(dx - headCx) <= 13 * pixScale) {
            zone = 'helmet';
          } else if (
            (relY >= 0.39 && relY <= 0.52 && vv < colMedV * 0.84 && ss < 0.52) ||
            (vv >= effBootThresh && vv < Math.min(0.29, colMedV * 0.76) && ss >= 0.14 && ss < 0.48 && hh >= 20 && hh <= 68 && relY < 0.58)
          ) {
            zone = 'webbing';
          } else if (relY > 0.51) {
            zone = 'pants';
          }

          const [nr, ng, nb] = shadeZone({
            zone,
            lum: luminance(R, G, B),
            medLum,
            origR: R, origG: G, origB: B,
            lx: dx - cx, ly: dy - cy,
            camoSample, palette,
          });
          out[idx] = nr | 0;
          out[idx + 1] = ng | 0;
          out[idx + 2] = nb | 0;
          out[idx + 3] = A;
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}
