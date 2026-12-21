// 100% Original CC0 Synthetic Demo Template Generator (Zero Third-Party Assets!)
// Procedurally renders a clean 3D-shaded 30-frame top-down soldier (6x5 grid, supports 1x/2x/4x scale!)
// outputting BOTH:
//   - Mode B lossless inputs: baseGray, maskId, and separate weapon layers (RIFLE, LMG, SMG, RPG)
//   - Mode A flat inputs: neutral field-gray flat sheets (NONE, RIFLE, LMG, SMG, RPG)
// So anyone can test every feature of FF-Uniform-Studio out-of-the-box with zero copyright issues!

import { clamp } from './color.js';
import { MASK_ID_COLORS } from './redress.js';

function createBuf(w, h) {
  return { width: w, height: h, data: new Uint8Array(w * h * 4) };
}

function setPx(buf, x, y, r, g, b, a = 255) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= buf.width || iy >= buf.height) return;
  const i = (iy * buf.width + ix) * 4;
  if (a >= 255 || buf.data[i + 3] === 0) {
    buf.data[i] = clamp(r) | 0;
    buf.data[i + 1] = clamp(g) | 0;
    buf.data[i + 2] = clamp(b) | 0;
    buf.data[i + 3] = clamp(a) | 0;
  } else {
    const af = a / 255;
    const ia = 1 - af;
    buf.data[i] = (r * af + buf.data[i] * ia) | 0;
    buf.data[i + 1] = (g * af + buf.data[i + 1] * ia) | 0;
    buf.data[i + 2] = (b * af + buf.data[i + 2] * ia) | 0;
    buf.data[i + 3] = clamp(a + buf.data[i + 3] * ia) | 0;
  }
}

// Draw a 3D top-left-lit ellipsoid into both gray buffer and maskId buffer
function drawEllipsoid(gray, mask, cx, cy, rx, ry, baseLum, zone, angle = 0) {
  const mCol = MASK_ID_COLORS[zone];
  const pad = Math.ceil(Math.max(rx, ry)) + 2;
  const ca = Math.cos(-angle);
  const sa = Math.sin(-angle);
  for (let dy = -pad; dy <= pad; dy++) {
    for (let dx = -pad; dx <= pad; dx++) {
      const u = (dx * ca - dy * sa) / Math.max(0.5, rx);
      const v = (dx * sa + dy * ca) / Math.max(0.5, ry);
      const d2 = u * u + v * v;
      if (d2 > 1.05) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2)));
      // Directional top-left light + hemisphere ambient
      const light = clamp(0.45 + 0.55 * (nz * 0.80 - u * 0.28 - v * 0.32), 0.25, 1.22);
      const val = clamp(baseLum * light);
      const alpha = d2 > 0.88 ? clamp(((1.05 - d2) / 0.17) * 255) : 255;
      setPx(gray, cx + dx, cy + dy, val, val, val, alpha);
      if (mask && alpha > 60) setPx(mask, cx + dx, cy + dy, mCol[0], mCol[1], mCol[2], 255);
    }
  }
}

function drawCapsule(gray, mask, x0, y0, x1, y1, radius, baseLum, zone) {
  const mCol = MASK_ID_COLORS[zone];
  const minX = Math.floor(Math.min(x0, x1) - radius - 1);
  const maxX = Math.ceil(Math.max(x0, x1) + radius + 1);
  const minY = Math.floor(Math.min(y0, y1) - radius - 1);
  const maxY = Math.ceil(Math.max(y0, y1) + radius + 1);
  const vx = x1 - x0;
  const vy = y1 - y0;
  const len2 = vx * vx + vy * vy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = clamp(((x - x0) * vx + (y - y0) * vy) / len2, 0, 1);
      const px = x0 + t * vx;
      const py = y0 + t * vy;
      const dx = x - px;
      const dy = y - py;
      const d = Math.hypot(dx, dy) / Math.max(0.4, radius);
      if (d > 1.08) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d)));
      const light = clamp(0.48 + 0.52 * (nz * 0.85 - (dx / (radius + 0.5)) * 0.25 - (dy / (radius + 0.5)) * 0.25), 0.28, 1.20);
      const val = clamp(baseLum * light);
      const alpha = d > 0.86 ? clamp(((1.08 - d) / 0.22) * 255) : 255;
      setPx(gray, x, y, val, val, val, alpha);
      if (mask && alpha > 60) setPx(mask, x, y, mCol[0], mCol[1], mCol[2], 255);
    }
  }
}

function drawWeaponToPose(wGray, wMask, ox, oy, row, col, weaponType, s) {
  if (weaponType === 'NONE') return;
  const cx = ox + 32 * s;
  const cy = oy + 32 * s;

  // Determine gun line (butt -> muzzle) by row pose
  let bx, by, mx, my, thick;
  const phase = (col / 5) * Math.PI * 2;
  if (row === 0) {
    // Dropped beside fallen body
    bx = cx + 8 * s; by = cy + 6 * s;
    mx = cx + 10 * s; my = cy - 9 * s;
  } else if (row === 1) {
    // Slung across waist during surrender/stagger
    bx = cx - 8 * s; by = cy + 2 * s;
    mx = cx + 8 * s; my = cy + 1 * s;
  } else if (row === 2) {
    // Crawling: weapon held horizontally in front
    const sway = Math.sin(phase) * 1.5 * s;
    bx = cx - 9 * s; by = cy - 11 * s + sway;
    mx = cx + 10 * s; my = cy - 13 * s - sway;
  } else if (row === 3) {
    // Kneeling/rising aiming upward
    const yShift = (col * 1.8) * s;
    bx = cx + 1 * s; by = cy - 1 * s + yShift * 0.4;
    mx = cx + 1 * s; my = cy - 19 * s + yShift * 0.3;
  } else {
    // Row 4: standing walking/firing upward-left
    const bob = Math.sin(phase) * 1.2 * s;
    bx = cx + 3 * s; by = cy + 4 * s + bob;
    mx = cx - 7 * s; my = cy - 11 * s + bob;
  }

  const dx = mx - bx;
  const dy = my - by;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  if (weaponType === 'RPG') {
    // Thick launcher tube + flared rear exhaust + warhead tip
    drawCapsule(wGray, wMask, bx - ux * 3 * s, by - uy * 3 * s, mx + ux * 2 * s, my + uy * 2 * s, 1.55 * s, 128, 'weapon_metal');
    drawCapsule(wGray, wMask, bx + ux * 4 * s, by + uy * 4 * s, bx + ux * 10 * s, by + uy * 10 * s, 1.8 * s, 136, 'weapon_furniture');
    drawEllipsoid(wGray, wMask, mx + ux * 3 * s, my + uy * 3 * s, 2.0 * s, 2.0 * s, 145, 'weapon_metal');
  } else if (weaponType === 'LMG') {
    // Long heavy machine gun + side ammo drum
    thick = 1.45 * s;
    drawCapsule(wGray, wMask, bx, by, mx + ux * 4 * s, my + uy * 4 * s, thick, 118, 'weapon_metal');
    drawCapsule(wGray, wMask, bx, by, bx + ux * 4.5 * s, by + uy * 4.5 * s, 1.65 * s, 125, 'weapon_furniture');
    // Ammo box/drum on side
    const px = -uy;
    const py = ux;
    drawEllipsoid(wGray, wMask, bx + ux * 7 * s + px * 2.2 * s, by + uy * 7 * s + py * 2.2 * s, 2.0 * s, 1.6 * s, 110, 'weapon_metal');
  } else if (weaponType === 'SMG') {
    // Compact carbine / AK with distinct furniture stock & handguard
    thick = 1.15 * s;
    drawCapsule(wGray, wMask, bx, by, mx - ux * 2 * s, my - uy * 2 * s, thick, 120, 'weapon_metal');
    drawCapsule(wGray, wMask, bx, by, bx + ux * 5 * s, by + uy * 5 * s, 1.35 * s, 138, 'weapon_furniture');
    drawCapsule(wGray, wMask, bx + ux * 8 * s, by + uy * 8 * s, bx + ux * 12 * s, by + uy * 12 * s, 1.25 * s, 138, 'weapon_furniture');
  } else {
    // RIFLE (G3 / FAL / M16)
    thick = 1.15 * s;
    drawCapsule(wGray, wMask, bx, by, mx + ux * 2 * s, my + uy * 2 * s, thick, 122, 'weapon_metal');
    drawCapsule(wGray, wMask, bx, by, bx + ux * 5 * s, by + uy * 5 * s, 1.35 * s, 134, 'weapon_furniture');
    drawCapsule(wGray, wMask, bx + ux * 9 * s, by + uy * 9 * s, bx + ux * 14 * s, by + uy * 14 * s, 1.25 * s, 134, 'weapon_furniture');
  }
}

/**
 * Generate a 100% original CC0 synthetic 6x5 template (supports scale = 1, 2, 4)
 */
export function generateCC0DemoTemplate(scale = 1) {
  const s = scale;
  const W = 384 * s;
  const H = 320 * s;
  const baseGray = createBuf(W, H);
  const maskId = createBuf(W, H);

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 6; c++) {
      const ox = c * 64 * s;
      const oy = r * 64 * s;
      const cx = ox + 32 * s;
      const cy = oy + 32 * s;
      const phase = (c / 6) * Math.PI * 2;
      const stride = Math.sin(phase) * 3.0 * s;

      if (r === 0) {
        // Row 0: Death / wounded fallen poses (with blood splatters)
        if (c < 5) {
          // Blood splatter halo underneath body
          for (let b = 0; b < 7; b++) {
            const ang = (b * 1.1 + c * 0.7);
            const dist = (4 + (b % 3) * 3.5) * s;
            drawEllipsoid(baseGray, maskId, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 1.2, (2.2 + (b % 2)) * s, (2.4 + (b % 2)) * s, 115, 'blood');
          }
        }
        // Fallen legs & boots (tagged as 'pants' so jacket/pants split works out of the box!)
        drawCapsule(baseGray, maskId, cx - 3 * s, cy + 4 * s, cx - 4 * s, cy + 16 * s, 2.3 * s, 128, 'pants');
        drawCapsule(baseGray, maskId, cx + 3 * s, cy + 4 * s, cx + 4 * s, cy + 16 * s, 2.3 * s, 128, 'pants');
        drawEllipsoid(baseGray, maskId, cx - 4 * s, cy + 18 * s, 2.2 * s, 2.6 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx + 4 * s, cy + 18 * s, 2.2 * s, 2.6 * s, 55, 'boots');
        // Torso + webbing
        drawEllipsoid(baseGray, maskId, cx, cy, 6.2 * s, 7.5 * s, 134, 'cloth');
        drawCapsule(baseGray, maskId, cx - 4 * s, cy - 5 * s, cx - 3 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx + 4 * s, cy - 5 * s, cx + 3 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        // Arms splayed
        drawCapsule(baseGray, maskId, cx - 5 * s, cy - 3 * s, cx - 10 * s, cy - 8 * s, 1.8 * s, 126, 'cloth');
        drawCapsule(baseGray, maskId, cx + 5 * s, cy - 3 * s, cx + 10 * s, cy - 6 * s, 1.8 * s, 126, 'cloth');
        drawEllipsoid(baseGray, maskId, cx - 10.5 * s, cy - 8.5 * s, 1.5 * s, 1.5 * s, 150, 'skin');
        drawEllipsoid(baseGray, maskId, cx + 10.5 * s, cy - 6.5 * s, 1.5 * s, 1.5 * s, 150, 'skin');
        // Helmet
        drawEllipsoid(baseGray, maskId, cx, cy - 9 * s, 4.4 * s, 4.6 * s, 146, 'helmet');
      } else if (r === 1) {
        // Row 1: Surrender / stunned arms raised
        const sway = Math.sin(phase) * 1.4 * s;
        drawCapsule(baseGray, maskId, cx - 3 * s, cy + 4 * s, cx - 5 * s, cy + 15 * s, 2.2 * s, 128, 'pants');
        drawCapsule(baseGray, maskId, cx + 3 * s, cy + 4 * s, cx + 5 * s, cy + 15 * s, 2.2 * s, 128, 'pants');
        drawEllipsoid(baseGray, maskId, cx - 5.5 * s, cy + 17 * s, 2.1 * s, 2.5 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx + 5.5 * s, cy + 17 * s, 2.1 * s, 2.5 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx, cy, 5.8 * s, 6.8 * s, 134, 'cloth');
        drawCapsule(baseGray, maskId, cx - 3.2 * s, cy - 5 * s, cx - 3.2 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx + 3.2 * s, cy - 5 * s, cx + 3.2 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx - 5 * s, cy - 2 * s, cx - 10 * s, cy - 8 * s + sway, 1.7 * s, 126, 'cloth');
        drawCapsule(baseGray, maskId, cx + 5 * s, cy - 2 * s, cx + 10 * s, cy - 8 * s - sway, 1.7 * s, 126, 'cloth');
        drawEllipsoid(baseGray, maskId, cx - 10.5 * s, cy - 9 * s + sway, 1.5 * s, 1.5 * s, 152, 'skin');
        drawEllipsoid(baseGray, maskId, cx + 10.5 * s, cy - 9 * s - sway, 1.5 * s, 1.5 * s, 152, 'skin');
        drawEllipsoid(baseGray, maskId, cx, cy - 7.5 * s, 4.3 * s, 4.4 * s, 146, 'helmet');
      } else if (r === 2) {
        // Row 2: Prone crawling cycle
        drawCapsule(baseGray, maskId, cx - 2.8 * s, cy + 4 * s, cx - 3.5 * s, cy + 15 * s + stride * 0.6, 2.2 * s, 128, 'pants');
        drawCapsule(baseGray, maskId, cx + 2.8 * s, cy + 4 * s, cx + 3.5 * s, cy + 15 * s - stride * 0.6, 2.2 * s, 128, 'pants');
        drawEllipsoid(baseGray, maskId, cx - 3.5 * s, cy + 17 * s + stride * 0.6, 2.0 * s, 2.6 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx + 3.5 * s, cy + 17 * s - stride * 0.6, 2.0 * s, 2.6 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx, cy, 5.6 * s, 7.2 * s, 134, 'cloth');
        drawCapsule(baseGray, maskId, cx - 3 * s, cy - 5 * s, cx - 3 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx + 3 * s, cy - 5 * s, cx + 3 * s, cy + 4 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx - 4.5 * s, cy - 4 * s, cx - 5 * s, cy - 12 * s - stride * 0.5, 1.7 * s, 126, 'cloth');
        drawCapsule(baseGray, maskId, cx + 4.5 * s, cy - 4 * s, cx + 5 * s, cy - 12 * s + stride * 0.5, 1.7 * s, 126, 'cloth');
        drawEllipsoid(baseGray, maskId, cx - 5 * s, cy - 13 * s - stride * 0.5, 1.5 * s, 1.5 * s, 152, 'skin');
        drawEllipsoid(baseGray, maskId, cx + 5 * s, cy - 13 * s + stride * 0.5, 1.5 * s, 1.5 * s, 152, 'skin');
        drawEllipsoid(baseGray, maskId, cx, cy - 7 * s, 4.3 * s, 4.4 * s, 146, 'helmet');
      } else if (r === 3) {
        // Row 3: Prone -> Kneeling -> Standing transition (cols 0..5 progressively shorter body length from top-down!)
        const tuck = c / 5; // 0 = prone, 1 = upright
        const legLen = (15 - tuck * 11) * s;
        drawCapsule(baseGray, maskId, cx - 2.6 * s, cy + 2 * s, cx - 3 * s, cy + 2 * s + legLen, 2.1 * s, 128, 'pants');
        drawCapsule(baseGray, maskId, cx + 2.6 * s, cy + 2 * s, cx + 3 * s, cy + 2 * s + legLen, 2.1 * s, 128, 'pants');
        if (legLen > 4 * s) {
          drawEllipsoid(baseGray, maskId, cx - 3 * s, cy + 3.5 * s + legLen, 2.0 * s, 2.2 * s, 55, 'boots');
          drawEllipsoid(baseGray, maskId, cx + 3 * s, cy + 3.5 * s + legLen, 2.0 * s, 2.2 * s, 55, 'boots');
        }
        drawEllipsoid(baseGray, maskId, cx, cy, 6.2 * s, (6.5 - tuck * 2.2) * s, 134, 'cloth');
        drawCapsule(baseGray, maskId, cx - 3.5 * s, cy - 2 * s, cx - 3.5 * s, cy + 3 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx + 3.5 * s, cy - 2 * s, cx + 3.5 * s, cy + 3 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx - 5 * s, cy - 2 * s, cx - 3 * s, cy - 9 * s + tuck * 3 * s, 1.8 * s, 126, 'cloth');
        drawCapsule(baseGray, maskId, cx + 5 * s, cy - 2 * s, cx + 3 * s, cy - 9 * s + tuck * 3 * s, 1.8 * s, 126, 'cloth');
        drawEllipsoid(baseGray, maskId, cx, cy - (4 - tuck * 3.5) * s, 4.5 * s, 4.5 * s, 148, 'helmet');
      } else {
        // Row 4: Top-down standing / walking / firing cycle (compact top-down silhouette!)
        const step = Math.sin(phase) * 2.5 * s;
        // Boots peeking forward/back on stride
        drawEllipsoid(baseGray, maskId, cx - 2.6 * s, cy + step * 1.4, 2.0 * s, 2.4 * s, 55, 'boots');
        drawEllipsoid(baseGray, maskId, cx + 2.6 * s, cy - step * 1.4, 2.0 * s, 2.4 * s, 55, 'boots');
        // Shoulders & torso
        drawEllipsoid(baseGray, maskId, cx, cy, 7.6 * s, 4.4 * s, 134, 'cloth');
        // Shoulder webbing straps
        drawCapsule(baseGray, maskId, cx - 4.2 * s, cy - 2.5 * s, cx - 4.2 * s, cy + 2.5 * s, 1.2 * s, 108, 'webbing');
        drawCapsule(baseGray, maskId, cx + 4.2 * s, cy - 2.5 * s, cx + 4.2 * s, cy + 2.5 * s, 1.2 * s, 108, 'webbing');
        // Arms forward/swinging
        drawCapsule(baseGray, maskId, cx - 6 * s, cy - 1 * s, cx - 5 * s, cy - 6 * s - step * 0.6, 1.8 * s, 126, 'cloth');
        drawCapsule(baseGray, maskId, cx + 6 * s, cy - 1 * s, cx + 5 * s, cy - 6 * s + step * 0.6, 1.8 * s, 126, 'cloth');
        drawEllipsoid(baseGray, maskId, cx - 5 * s, cy - 7 * s - step * 0.6, 1.4 * s, 1.4 * s, 152, 'skin');
        drawEllipsoid(baseGray, maskId, cx + 5 * s, cy - 7 * s + step * 0.6, 1.4 * s, 1.4 * s, 152, 'skin');
        // Helmet crown centered on top
        drawEllipsoid(baseGray, maskId, cx, cy - 0.5 * s, 4.7 * s, 4.7 * s, 150, 'helmet');
      }
    }
  }

  // Generate separate lossless weapon layers for RIFLE, LMG, SMG, RPG
  const weaponLayers = {};
  for (const wt of ['RIFLE', 'LMG', 'SMG', 'RPG']) {
    const wGray = createBuf(W, H);
    const wMask = createBuf(W, H);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        drawWeaponToPose(wGray, wMask, c * 64 * s, r * 64 * s, r, c, wt, s);
      }
    }
    weaponLayers[wt] = { grayImg: wGray, maskImg: wMask };
  }

  // Generate optional CC0 swappable headgear overlays (boonie hat, peaked cap, beret)
  const headgearLayers = {};
  for (const hg of ['boonie', 'beret', 'conical']) {
    const hGray = createBuf(W, H);
    const hMask = createBuf(W, H);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 6; c++) {
        const cx = c * 64 * s + 32 * s;
        const cy = r * 64 * s + 32 * s;
        const hy = r === 0 ? cy - 9 * s : r === 1 ? cy - 7.5 * s : r === 2 ? cy - 7 * s : r === 3 ? cy - (4 - (c / 5) * 3.5) * s : cy - 0.5 * s;
        if (hg === 'boonie') {
          drawEllipsoid(hGray, hMask, cx, hy, 6.8 * s, 6.5 * s, 128, 'helmet');
          drawEllipsoid(hGray, hMask, cx, hy, 4.3 * s, 4.3 * s, 152, 'helmet');
        } else if (hg === 'beret') {
          drawEllipsoid(hGray, hMask, cx + 0.8 * s, hy, 5.2 * s, 4.5 * s, 146, 'patch', 0.25);
        } else if (hg === 'conical') {
          drawEllipsoid(hGray, hMask, cx, hy, 7.6 * s, 7.6 * s, 156, 'webbing');
          drawEllipsoid(hGray, hMask, cx, hy, 2.6 * s, 2.6 * s, 178, 'webbing');
        }
      }
    }
    headgearLayers[hg] = { grayImg: hGray, maskImg: hMask };
  }

  // Also synthesize neutral Mode A flat sheets (field-gray uniform + skin + boots + crimson blood + weapon)
  const makeFlatFromMasked = (wt) => {
    const flat = createBuf(W, H);
    const wLayer = wt !== 'NONE' ? weaponLayers[wt] : null;
    const flatColorMap = {
      cloth: [96, 98, 90],
      pants: [96, 98, 90],
      helmet: [104, 106, 96],
      webbing: [74, 68, 56],
      skin: [176, 126, 106],
      boots: [34, 35, 38],
      blood: [185, 22, 18],
      weapon_metal: [52, 56, 62],
      weapon_furniture: [110, 68, 42],
      patch: [150, 48, 48],
    };
    const composite = (gImg, mImg) => {
      for (let i = 0; i < W * H * 4; i += 4) {
        const a = gImg.data[i + 3];
        if (a === 0) continue;
        const lum = gImg.data[i] / 128;
        // Find zone
        let best = 'cloth';
        let bestD = Infinity;
        for (const [z, ref] of Object.entries(MASK_ID_COLORS)) {
          const d = (mImg.data[i] - ref[0]) ** 2 + (mImg.data[i + 1] - ref[1]) ** 2 + (mImg.data[i + 2] - ref[2]) ** 2;
          if (d < bestD) { bestD = d; best = z; }
        }
        const fc = flatColorMap[best];
        const nr = clamp(fc[0] * lum);
        const ng = clamp(fc[1] * lum);
        const nb = clamp(fc[2] * lum);
        if (a === 255 || flat.data[i + 3] === 0) {
          flat.data[i] = nr | 0; flat.data[i + 1] = ng | 0; flat.data[i + 2] = nb | 0; flat.data[i + 3] = a;
        } else {
          const af = a / 255; const ia = 1 - af;
          flat.data[i] = (nr * af + flat.data[i] * ia) | 0;
          flat.data[i + 1] = (ng * af + flat.data[i + 1] * ia) | 0;
          flat.data[i + 2] = (nb * af + flat.data[i + 2] * ia) | 0;
          flat.data[i + 3] = clamp(a + flat.data[i + 3] * ia) | 0;
        }
      }
    };
    composite(baseGray, maskId);
    if (wLayer) composite(wLayer.grayImg, wLayer.maskImg);
    return flat;
  };

  const flatSheets = {
    NONE: makeFlatFromMasked('NONE'),
    RIFLE: makeFlatFromMasked('RIFLE'),
    LMG: makeFlatFromMasked('LMG'),
    SMG: makeFlatFromMasked('SMG'),
    RPG: makeFlatFromMasked('RPG'),
  };

  // Synthesize matching 16-slot CC0 side-profile master (1024*s x 110*s: profileBaseGray, profileMaskId, profileFlat)
  const PW = 1024 * s;
  const PH = 110 * s;
  const profileBaseGray = createBuf(PW, PH);
  const profileMaskId = createBuf(PW, PH);

  for (let slot = 0; slot < 16; slot++) {
    if (slot === 13 || slot === 14) continue; // Reserved empty slots per Firefight spec
    const ox = slot * 64 * s;
    const isKneel = slot === 12;
    const isSeated = slot === 15;
    const footY = 106 * s;
    const cx = ox + 30 * s;

    if (isSeated) {
      // Seated vehicle/gun crew (facing right, ~82px tall, foot strictly <= 106*s)
      const headY = 33 * s;
      drawCapsule(profileBaseGray, profileMaskId, cx - 3 * s, 70 * s, cx + 11 * s, 72 * s, 5.2 * s, 126, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx + 11 * s, 72 * s, cx + 12 * s, 93 * s, 4.4 * s, 124, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx + 11 * s, 93 * s, cx + 16 * s, footY - 3 * s, 3.4 * s, 54, 'boots');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 16 * s, footY - 2 * s, 4.4 * s, 2.2 * s, 52, 'boots');
      drawCapsule(profileBaseGray, profileMaskId, cx - 2 * s, 45 * s, cx - 1 * s, 70 * s, 7.5 * s, 134, 'cloth');
      drawCapsule(profileBaseGray, profileMaskId, cx - 5 * s, 66 * s, cx + 6 * s, 66 * s, 2.0 * s, 102, 'webbing');
      drawCapsule(profileBaseGray, profileMaskId, cx, 49 * s, cx + 11 * s, 61 * s, 3.2 * s, 130, 'cloth');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 12.5 * s, 61.5 * s, 2.3 * s, 2.1 * s, 152, 'skin');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 2.5 * s, headY + 3 * s, 5.0 * s, 5.6 * s, 150, 'skin');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 0.5 * s, headY - 0.5 * s, 7.2 * s, 5.6 * s, 146, 'helmet');
    } else if (isKneel) {
      // Kneeling disposable AT gunner (~72px tall, footY=106*s)
      const headY = 42 * s;
      drawCapsule(profileBaseGray, profileMaskId, cx - 4 * s, 78 * s, cx - 9 * s, footY - 2 * s, 4.0 * s, 124, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx + 2 * s, 76 * s, cx + 11 * s, 84 * s, 4.0 * s, 128, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx + 11 * s, 84 * s, cx + 12 * s, footY - 3 * s, 3.6 * s, 126, 'pants');
      drawEllipsoid(profileBaseGray, profileMaskId, cx - 10 * s, footY - 1 * s, 3.2 * s, 2.5 * s, 54, 'boots');
      drawCapsule(profileBaseGray, profileMaskId, cx + 12 * s, footY - 3 * s, cx + 17 * s, footY - 1 * s, 3.0 * s, 54, 'boots');
      drawCapsule(profileBaseGray, profileMaskId, cx - 1 * s, 53 * s, cx - 1 * s, 77 * s, 6.2 * s, 134, 'cloth');
      drawCapsule(profileBaseGray, profileMaskId, cx - 6 * s, 74 * s, cx + 5 * s, 74 * s, 1.9 * s, 102, 'webbing');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 2 * s, headY + 3 * s, 4.4 * s, 5.0 * s, 150, 'skin');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 0.5 * s, headY, 6.3 * s, 5.0 * s, 146, 'helmet');
      // Shoulder disposable launcher tube
      drawCapsule(profileBaseGray, profileMaskId, cx - 14 * s, 55 * s, cx + 20 * s, 46 * s, 2.4 * s, 130, 'weapon_furniture');
      drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 56 * s, cx + 10 * s, 51 * s, 2.6 * s, 130, 'cloth');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 11 * s, 50 * s, 2.0 * s, 2.0 * s, 152, 'skin');
    } else {
      // Standing soldier (~99px tall, head ~10*s..foot ~106*s, sturdy proportions facing right)
      const headY = 15 * s;
      // Back & front legs (pants + boots)
      drawCapsule(profileBaseGray, profileMaskId, cx - 3.5 * s, 58 * s, cx - 8.5 * s, 91 * s, 5.0 * s, 122, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx + 3.5 * s, 58 * s, cx + 8.5 * s, 91 * s, 5.1 * s, 130, 'pants');
      drawCapsule(profileBaseGray, profileMaskId, cx - 8.5 * s, 91 * s, cx - 9 * s, footY - 2 * s, 3.8 * s, 54, 'boots');
      drawEllipsoid(profileBaseGray, profileMaskId, cx - 7 * s, footY - 1 * s, 4.6 * s, 2.2 * s, 52, 'boots');
      drawCapsule(profileBaseGray, profileMaskId, cx + 8.5 * s, 91 * s, cx + 9 * s, footY - 2 * s, 3.9 * s, 56, 'boots');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 11.5 * s, footY - 1 * s, 4.8 * s, 2.2 * s, 54, 'boots');
      // Flamethrower twin backpack tanks on slot 10
      if (slot === 10) {
        drawCapsule(profileBaseGray, profileMaskId, cx - 11 * s, 29 * s, cx - 11 * s, 52 * s, 4.2 * s, 118, 'weapon_furniture');
      }
      // Torso jacket + shoulder patch + belt/harness webbing
      drawCapsule(profileBaseGray, profileMaskId, cx, 28 * s, cx, 57 * s, 8.2 * s, 134, 'cloth');
      drawEllipsoid(profileBaseGray, profileMaskId, cx - 1 * s, 33 * s, 2.5 * s, 2.8 * s, 140, 'patch');
      drawCapsule(profileBaseGray, profileMaskId, cx - 7.5 * s, 53 * s, cx + 7.5 * s, 53 * s, 2.3 * s, 102, 'webbing');
      drawCapsule(profileBaseGray, profileMaskId, cx - 2.5 * s, 27 * s, cx - 3.5 * s, 52 * s, 1.5 * s, 106, 'webbing');
      drawCapsule(profileBaseGray, profileMaskId, cx + 3.5 * s, 27 * s, cx + 4.5 * s, 52 * s, 1.5 * s, 106, 'webbing');
      // Head + face + helmet
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 2.6 * s, headY + 3.2 * s, 5.2 * s, 5.8 * s, 152, 'skin');
      drawEllipsoid(profileBaseGray, profileMaskId, cx + 0.6 * s, headY - 0.6 * s, 7.4 * s, 5.7 * s, 146, 'helmet');

      // Arms + Slot-specific side-view weapon (strictly inside 64*s column bounds!)
      if (slot === 0) {
        drawCapsule(profileBaseGray, profileMaskId, cx, 32 * s, cx + 2 * s, 54 * s, 2.8 * s, 128, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 2.5 * s, 56 * s, 2.1 * s, 2.2 * s, 152, 'skin');
      } else if (slot === 1) {
        // Pistol raised
        drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 32 * s, cx + 16 * s, 26 * s, 2.6 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 17 * s, 25.5 * s, 2.0 * s, 2.0 * s, 152, 'skin');
        drawCapsule(profileBaseGray, profileMaskId, cx + 18 * s, 24 * s, cx + 24 * s, 23 * s, 1.4 * s, 118, 'weapon_metal');
      } else if (slot === 11) {
        // Shoulder RPG launcher
        drawCapsule(profileBaseGray, profileMaskId, cx - 16 * s, 28 * s, cx + 22 * s, 22 * s, 2.4 * s, 124, 'weapon_metal');
        drawCapsule(profileBaseGray, profileMaskId, cx - 2 * s, 26 * s, cx + 8 * s, 24.5 * s, 2.6 * s, 134, 'weapon_furniture');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 24 * s, 21.5 * s, 2.8 * s, 2.2 * s, 132, 'weapon_furniture');
        drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 33 * s, cx + 11 * s, 26 * s, 2.6 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 11.5 * s, 25.5 * s, 2.0 * s, 2.0 * s, 152, 'skin');
      } else if (slot === 5) {
        // Long AT rifle held diagonally across chest
        drawCapsule(profileBaseGray, profileMaskId, cx - 8 * s, 10 * s, cx + 20 * s, 72 * s, 1.6 * s, 118, 'weapon_metal');
        drawCapsule(profileBaseGray, profileMaskId, cx + 6 * s, 42 * s, cx + 16 * s, 64 * s, 2.1 * s, 134, 'weapon_furniture');
        drawCapsule(profileBaseGray, profileMaskId, cx, 33 * s, cx + 9 * s, 44 * s, 2.7 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 10 * s, 45 * s, 2.0 * s, 2.0 * s, 152, 'skin');
      } else if (slot === 8) {
        // LMG hip/chest carry with bipod
        drawCapsule(profileBaseGray, profileMaskId, cx - 2 * s, 40 * s, cx + 26 * s, 46 * s, 1.9 * s, 118, 'weapon_metal');
        drawCapsule(profileBaseGray, profileMaskId, cx - 4 * s, 39 * s, cx + 4 * s, 41 * s, 2.3 * s, 134, 'weapon_furniture');
        drawCapsule(profileBaseGray, profileMaskId, cx + 21 * s, 46 * s, cx + 24 * s, 55 * s, 1.0 * s, 110, 'weapon_metal');
        drawCapsule(profileBaseGray, profileMaskId, cx, 33 * s, cx + 10 * s, 42 * s, 2.7 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 11 * s, 42.5 * s, 2.0 * s, 2.0 * s, 152, 'skin');
      } else if (slot === 4 || slot === 9 || slot === 10) {
        // Assault rifle / SMG / Flamethrower wand held at hip-chest ready
        const reach = slot === 9 ? 21 : 25;
        drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 38 * s, cx + reach * s, 37 * s, 1.7 * s, 118, 'weapon_metal');
        if (slot !== 10) {
          drawCapsule(profileBaseGray, profileMaskId, cx - 3 * s, 39 * s, cx + 5 * s, 38 * s, 2.1 * s, 136, 'weapon_furniture');
          drawCapsule(profileBaseGray, profileMaskId, cx + 10 * s, 38 * s, cx + 12 * s, 47 * s, 1.4 * s, 115, 'weapon_metal');
        }
        drawCapsule(profileBaseGray, profileMaskId, cx, 33 * s, cx + 10 * s, 39 * s, 2.7 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 11 * s, 38.5 * s, 2.0 * s, 2.0 * s, 152, 'skin');
      } else {
        // Rifle / Semi / Carbine / Shotgun shoulder-aimed right (slots 2, 3, 6, 7)
        const barrelEnd = slot === 6 ? 24 : 28;
        drawCapsule(profileBaseGray, profileMaskId, cx + 3 * s, 28 * s, cx + barrelEnd * s, 26 * s, 1.5 * s, 118, 'weapon_metal');
        drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 29 * s, cx + 15 * s, 27.5 * s, 2.0 * s, 136, 'weapon_furniture');
        drawCapsule(profileBaseGray, profileMaskId, cx + 1 * s, 33 * s, cx + 13 * s, 29 * s, 2.6 * s, 130, 'cloth');
        drawEllipsoid(profileBaseGray, profileMaskId, cx + 14 * s, 28 * s, 2.0 * s, 2.0 * s, 152, 'skin');
      }
    }
  }

  // Synthesize flat profile sheet from profileBaseGray + profileMaskId
  const profileFlat = createBuf(PW, PH);
  const pColorMap = {
    cloth: [96, 98, 90],
    pants: [92, 94, 86],
    helmet: [104, 106, 96],
    webbing: [74, 68, 56],
    skin: [178, 128, 106],
    boots: [34, 35, 38],
    blood: [185, 22, 18],
    weapon_metal: [52, 56, 62],
    weapon_furniture: [114, 70, 42],
    patch: [150, 48, 48],
  };
  for (let i = 0; i < PW * PH * 4; i += 4) {
    const a = profileBaseGray.data[i + 3];
    if (a === 0) continue;
    const lum = profileBaseGray.data[i] / 128;
    let best = 'cloth', bestD = Infinity;
    for (const [z, ref] of Object.entries(MASK_ID_COLORS)) {
      const d = (profileMaskId.data[i] - ref[0]) ** 2 + (profileMaskId.data[i + 1] - ref[1]) ** 2 + (profileMaskId.data[i + 2] - ref[2]) ** 2;
      if (d < bestD) { bestD = d; best = z; }
    }
    const fc = pColorMap[best];
    profileFlat.data[i] = clamp(fc[0] * lum) | 0;
    profileFlat.data[i + 1] = clamp(fc[1] * lum) | 0;
    profileFlat.data[i + 2] = clamp(fc[2] * lum) | 0;
    profileFlat.data[i + 3] = a;
  }

  return {
    scale: s,
    baseGray,
    maskId,
    weaponLayers,
    headgearLayers,
    flatSheets,
    profileBaseGray,
    profileMaskId,
    profileFlat,
  };
}
