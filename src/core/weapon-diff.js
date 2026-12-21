// Portable Weapon Diff Extractor & Overlay Compositor
// Extracts ONLY the weapon (+ moved hands/sleeves) by diffing any WEAPON_X sheet against WEAPON_NONE,
// and composites it cleanly onto any redressed soldier body!

import { clamp, hexToRgb, rgbToHsv, luminance } from './color.js';
import { createCamoSampler } from './camo.js';
import { computeCellCentroids, WEAPON_STYLES } from './redress.js';

/**
 * Extract portable weapon diff RGBA image (and optional ID mask) from (weaponImg - noneImg)
 */
export function extractWeaponDiff(weaponImg, noneImg, diffThreshold = 38) {
  if (weaponImg.width !== noneImg.width || weaponImg.height !== noneImg.height) {
    throw new Error(`Dimension mismatch: weapon=${weaponImg.width}x${weaponImg.height}, none=${noneImg.width}x${noneImg.height}`);
  }
  const w = weaponImg.width;
  const h = weaponImg.height;
  const diffData = new Uint8Array(w * h * 4);
  const maskData = new Uint8Array(w * h * 4);
  let extractedPx = 0;

  for (let i = 0; i < w * h * 4; i += 4) {
    const aN = noneImg.data[i + 3];
    const aW = weaponImg.data[i + 3];
    let keep = false;
    if (aW > 14 && aN <= 14) {
      keep = true;
    } else if (aW > 14 && aN > 14) {
      const dr =
        Math.abs(weaponImg.data[i] - noneImg.data[i]) +
        Math.abs(weaponImg.data[i + 1] - noneImg.data[i + 1]) +
        Math.abs(weaponImg.data[i + 2] - noneImg.data[i + 2]);
      if (dr > diffThreshold) keep = true;
    }
    if (!keep) continue;

    extractedPx++;
    const r = weaponImg.data[i];
    const g = weaponImg.data[i + 1];
    const b = weaponImg.data[i + 2];
    diffData[i] = r;
    diffData[i + 1] = g;
    diffData[i + 2] = b;
    diffData[i + 3] = aW;

    // Auto-tag mask_id for Mode B compatibility
    const [hue, sat, val] = rgbToHsv(r, g, b);
    let tag = [255, 255, 255]; // weapon_metal default
    if (hue >= 7 && hue <= 30 && sat >= 0.24 && val >= 0.40 && r - b > 20 && r - g > 10) {
      tag = [255, 255, 0]; // skin (hands)
    } else if (hue >= 12 && hue <= 42 && sat >= 0.28 && val >= 0.16 && val <= 0.62) {
      tag = [255, 128, 0]; // weapon_furniture (wood/tan stock)
    } else if (sat < 0.30 && val > 0.42) {
      tag = [255, 0, 0]; // cloth (moved sleeve)
    }
    maskData[i] = tag[0];
    maskData[i + 1] = tag[1];
    maskData[i + 2] = tag[2];
    maskData[i + 3] = aW;
  }

  return {
    diffImg: { width: w, height: h, data: diffData },
    maskImg: { width: w, height: h, data: maskData },
    extractedPx,
  };
}

/**
 * Composite an extracted weapon diff image onto a redressed WEAPON_NONE base image
 */
export function applyWeaponDiff(dressedNone, weaponDiffImg, cfg = {}) {
  const w = dressedNone.width;
  const h = dressedNone.height;
  if (weaponDiffImg.width !== w || weaponDiffImg.height !== h) {
    throw new Error('Weapon diff size must match dressed base sheet size');
  }
  const cols = 6;
  const rows = 5;
  const cellW = Math.floor(w / cols);
  const cellH = Math.floor(h / rows);
  const scaleFactor = cellW / 64;

  const out = new Uint8Array(dressedNone.data);
  const cents = computeCellCentroids(dressedNone, cols, rows);
  const camoSample = createCamoSampler(cfg.camo || {});
  const wStyle = WEAPON_STYLES[cfg.weaponStyle] || WEAPON_STYLES.metal_black;
  const skinRgb = hexToRgb(cfg.skin || '#a87452');
  const metalRgb = hexToRgb(cfg.weaponMetal || wStyle.metal);
  const furnRgb = hexToRgb(cfg.weaponFurniture || wStyle.furniture);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const [cx, cy] = cents[r * cols + c];
      for (let dy = 0; dy < cellH; dy++) {
        for (let dx = 0; dx < cellW; dx++) {
          const idx = ((r * cellH + dy) * w + (c * cellW + dx)) * 4;
          const A = weaponDiffImg.data[idx + 3];
          if (A < 12) continue;

          const R = weaponDiffImg.data[idx];
          const G = weaponDiffImg.data[idx + 1];
          const B = weaponDiffImg.data[idx + 2];
          const [hue, sat, val] = rgbToHsv(R, G, B);
          const lum = luminance(R, G, B);

          let nr = R;
          let ng = G;
          let nb = B;

          if (r === 0 && (hue < 18 || hue > 340) && sat > 0.40 && R > 35) {
            // Preserve blood
            nr = R;
            ng = G;
            nb = B;
          } else if (hue >= 8 && hue <= 30 && sat >= 0.25 && val >= 0.42 && R - B > 20 && R - G > 10) {
            const sRel = clamp(lum / 0.58, 0.55, 1.25);
            nr = clamp(skinRgb[0] * sRel);
            ng = clamp(skinRgb[1] * sRel);
            nb = clamp(skinRgb[2] * sRel);
          } else if (sat < 0.30 && val > 0.42) {
            const camo = camoSample((dx - cx) / scaleFactor, (dy - cy) / scaleFactor, false);
            const lRel = clamp(lum / 0.62, 0.52, 1.25);
            nr = clamp(camo[0] * lRel);
            ng = clamp(camo[1] * lRel);
            nb = clamp(camo[2] * lRel);
          } else if (hue >= 12 && hue <= 42 && sat >= 0.26 && val >= 0.16 && val <= 0.62) {
            const fRel = clamp(lum / 0.30, 0.58, 1.38);
            nr = clamp(furnRgb[0] * fRel);
            ng = clamp(furnRgb[1] * fRel);
            nb = clamp(furnRgb[2] * fRel);
          } else {
            const mRel = clamp(lum / 0.23, 0.50, 1.52);
            nr = clamp(metalRgb[0] * mRel);
            ng = clamp(metalRgb[1] * mRel);
            nb = clamp(metalRgb[2] * mRel);
          }

          if (A > 200 || out[idx + 3] < 40) {
            out[idx] = nr | 0;
            out[idx + 1] = ng | 0;
            out[idx + 2] = nb | 0;
            out[idx + 3] = A;
          } else {
            const af = A / 255;
            const ia = 1 - af;
            out[idx] = (nr * af + out[idx] * ia) | 0;
            out[idx + 1] = (ng * af + out[idx + 1] * ia) | 0;
            out[idx + 2] = (nb * af + out[idx + 2] * ia) | 0;
            out[idx + 3] = clamp(A + out[idx + 3] * ia) | 0;
          }
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}
