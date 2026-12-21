// Dual-Pipeline Infantry Top-Down Redress Engine
// Pipeline A ("flat"): Automatic HSV + luminance + weapon-diff segmentation on any standard flat 6x5 sheet
// Pipeline B ("masked"): Lossless Blender/3D pipeline using base_gray.png + mask_id.png + optional weapon layers
// Resolution-independent: supports 1x (384x320), 2x (768x640), 4x (1536x1280) automatically!

import { clamp, hexToRgb, rgbToHsv, luminance } from './color.js';
import { createCamoSampler } from './camo.js';

export const WEAPON_STYLES = {
  metal_black: {
    nameZh: '现代哑光纯黑/枪灰 (如 MG3 / M16)',
    nameEn: 'Matte Black / Gunmetal (MG3 / M16)',
    metal: '#2c3035',
    furniture: '#262a2e',
  },
  g3_olive: {
    nameZh: '橄榄绿护木 + 枪铁 (如 G3A3 / AUG)',
    nameEn: 'Olive Green Furniture + Gunmetal (G3)',
    metal: '#2c3035',
    furniture: '#525c34',
  },
  ak_wood: {
    nameZh: '红棕木托 + 暗钢 (如 AK / 56式)',
    nameEn: 'Reddish Wood + Dark Steel (AK / Type 56)',
    metal: '#2c2f34',
    furniture: '#8c4b26',
  },
  tan_fde: {
    nameZh: '沙色/FDE 战术护木 + 暗钢',
    nameEn: 'Flat Dark Earth (FDE) + Gunmetal',
    metal: '#2d3034',
    furniture: '#8e7b56',
  },
  rpg_olive: {
    nameZh: '军绿发射筒 + 木质护热板 (如 RPG-7)',
    nameEn: 'Olive Launcher + Wood Shield (RPG-7)',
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
  switch (zone) {
    case 'blood': {
      // If Mode B grayscale blood (low saturation), tint crimson; if Mode A already crimson, keep untouched!
      const [, sat] = rgbToHsv(origR, origG, origB);
      if (sat > 0.35 && origR > origG + 12) return [origR, origG, origB];
      const bRel = clamp(lum / 0.45, 0.35, 1.35);
      return [clamp(185 * bRel), clamp(18 * bRel), clamp(16 * bRel)];
    }
    case 'boots': {
      const k = clamp(lum / Math.max(0.18, medLum * 0.65), 0.35, 1.35);
      return [
        clamp(palette.boots[0] * k),
        clamp(palette.boots[1] * k),
        clamp(palette.boots[2] * k),
      ];
    }
    case 'skin': {
      const sRel = clamp(lum / 0.56, 0.52, 1.28);
      return [
        clamp(palette.skin[0] * sRel),
        clamp(palette.skin[1] * sRel),
        clamp(palette.skin[2] * sRel),
      ];
    }
    case 'webbing': {
      const wRel = clamp(lum / Math.max(0.22, medLum * 0.78), 0.58, 1.30);
      return [
        clamp(palette.webbing[0] * wRel),
        clamp(palette.webbing[1] * wRel),
        clamp(palette.webbing[2] * wRel),
      ];
    }
    case 'patch': {
      const pRel = clamp(lum / Math.max(0.28, medLum), 0.60, 1.25);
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
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.22), 0.88), 0.45, 1.38);
      return [clamp(camo[0] * lRel), clamp(camo[1] * lRel), clamp(camo[2] * lRel)];
    }
    case 'pants': {
      const base = palette.pantsColor || camoSample(lx / scaleFactor, ly / scaleFactor, false);
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.22), 0.88), 0.45, 1.36);
      return [clamp(base[0] * lRel), clamp(base[1] * lRel), clamp(base[2] * lRel)];
    }
    case 'cloth':
    default: {
      const camo = camoSample(lx / scaleFactor, ly / scaleFactor, false);
      const lRel = clamp(Math.pow(lum / Math.max(medLum, 0.22), 0.88), 0.45, 1.36);
      return [clamp(camo[0] * lRel), clamp(camo[1] * lRel), clamp(camo[2] * lRel)];
    }
  }
}

function buildPalette(cfg = {}, scaleFactor = 1) {
  const wStyle = WEAPON_STYLES[cfg.weaponStyle] || WEAPON_STYLES.metal_black;
  return {
    webbing: hexToRgb(cfg.webbing || '#6e6040'),
    boots: hexToRgb(cfg.boots || '#242528'),
    skin: hexToRgb(cfg.skin || '#a87452'),
    patch: hexToRgb(cfg.patch || '#cc3333'),
    pantsColor: cfg.pantsColor ? hexToRgb(cfg.pantsColor) : null,
    weaponMetal: hexToRgb(cfg.weaponMetal || wStyle.metal),
    weaponFurniture: hexToRgb(cfg.weaponFurniture || wStyle.furniture),
    scaleFactor,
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
function compositeMaskedOverlay({ overlay, dest, w, h, cols, rows, cents, camoSample, palette, defaultZone = 'weapon_metal', medLum = 0.50 }) {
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
  const bootThresh = opts.bootThresh ?? 0.205;

  // 1. Blood (Row 0 death splatters)
  if (row === 0 && (h < 20 || h > 335) && s > 0.36 && r > 32 && r - g > 14) {
    return 'blood';
  }
  // 2. Weapon diff pixels (diffed against WEAPON_NONE)
  if (isWeaponDiff) {
    if (h >= 7 && h <= 30 && s >= 0.22 && v >= 0.38 && r - b >= 20 && r - g >= 12) return 'skin';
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
  // 3. Skin
  if (h >= 6 && h <= 32 && s >= 0.21 && v >= 0.38 && r - b >= 18 && r - g >= 10) {
    return 'skin';
  }
  // 4. Black boots / deep outlines
  if (v < bootThresh && s < 0.35) {
    return 'boots';
  }
  // 5. Webbing / straps / dark pouches (slightly darker/warmer)
  if (v >= bootThresh && v < 0.29 && s >= 0.14 && s < 0.48 && h >= 22 && h <= 65) {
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
  const palette = buildPalette(cfg, scaleFactor);
  const flatOpts = cfg.flatOptions || {};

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

      // Per-cell median cloth luminance
      const clothLums = [];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const a = targetImg.data[idx + 3];
          if (a < 180) continue;
          const zone = classifyFlatPixel(
            targetImg.data[idx],
            targetImg.data[idx + 1],
            targetImg.data[idx + 2],
            a,
            wMask[dy * cellW + dx] === 1,
            r,
            flatOpts
          );
          if (zone === 'cloth') {
            clothLums.push(luminance(targetImg.data[idx], targetImg.data[idx + 1], targetImg.data[idx + 2]));
          }
        }
      }
      clothLums.sort((a, b) => a - b);
      const medLum = clothLums.length ? clothLums[clothLums.length >> 1] : 0.36;

      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const R = targetImg.data[idx];
          const G = targetImg.data[idx + 1];
          const B = targetImg.data[idx + 2];
          const A = targetImg.data[idx + 3];
          if (A === 0) continue;

          const isW = wMask[dy * cellW + dx] === 1;
          let zone = classifyFlatPixel(R, G, B, A, isW, r, flatOpts);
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
      overlay: headgearLayer,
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
      overlay: headgearLayer,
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
