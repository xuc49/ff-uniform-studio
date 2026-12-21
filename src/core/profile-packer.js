import { checkProfile } from './project.js';
// 16-Slot Side-Profile Auto-Packer (uniform_profile_<code>.png)
// Auto-trims, defringes white halos, scales to uniform height, locks foot baseline (footY = 107),
// and fills all 16 slots cleanly (zero WW2 leftover slots!).
// Supports scale = 1 (1024x110), scale = 2 (2048x220), scale = 4 (4096x440).

import { clamp } from './color.js';

export const PROFILE_SLOTS = [
  { idx: 0,  key: 'NONE',          zh: '0 空手 (必需)',          en: '0 Unarmed (Required)',      fallback: [],         heightRatio: 1.0 },
  { idx: 1,  key: 'PISTOL',        zh: '1 手枪/指挥',            en: '1 Pistol / Officer',        fallback: [0],        heightRatio: 1.0 },
  { idx: 2,  key: 'RIFLE',         zh: '2 栓动/主力步枪 (必需)', en: '2 Bolt / Main Rifle (Req)', fallback: [0],        heightRatio: 1.0 },
  { idx: 3,  key: 'SEMI_RIFLE',    zh: '3 半自动步枪',           en: '3 Semi-Auto Rifle',         fallback: [2, 0],     heightRatio: 1.0 },
  { idx: 4,  key: 'AUTO_RIFLE',    zh: '4 自动/突击步枪',        en: '4 Assault / Auto Rifle',    fallback: [3, 2, 0],  heightRatio: 1.0 },
  { idx: 5,  key: 'AT_RIFLE',      zh: '5 反坦克枪',             en: '5 AT Rifle',                fallback: [11, 2, 0], heightRatio: 1.0 },
  { idx: 6,  key: 'CARBINE',       zh: '6 卡宾枪',               en: '6 Carbine',                 fallback: [2, 0],     heightRatio: 1.0 },
  { idx: 7,  key: 'SHOTGUN',       zh: '7 霰弹枪',               en: '7 Shotgun',                 fallback: [6, 2, 0],  heightRatio: 1.0 },
  { idx: 8,  key: 'LMG',           zh: '8 轻机枪',               en: '8 Light Machine Gun',       fallback: [2, 0],     heightRatio: 1.0 },
  { idx: 9,  key: 'SMG',           zh: '9 冲锋枪 SMG',           en: '9 SMG',                     fallback: [4, 2, 0],  heightRatio: 1.0 },
  { idx: 10, key: 'FLAMETHROWER',  zh: '10 喷火器',              en: '10 Flamethrower',           fallback: [9, 4, 0],  heightRatio: 1.0 },
  { idx: 11, key: 'RPG',           zh: '11 火箭筒/反坦克',       en: '11 RPG / AT Launcher',      fallback: [2, 0],     heightRatio: 1.0 },
  { idx: 12, key: 'DISPOSABLE_AT', zh: '12 一次性反坦克 (跪姿)', en: '12 Disposable AT (Kneel)',  fallback: [11, 2, 0], heightRatio: 0.73 },
  { idx: 13, key: 'EXTRA_1',       zh: '13 预留空位',            en: '13 Reserved',               fallback: [],         heightRatio: 1.0 },
  { idx: 14, key: 'EXTRA_2',       zh: '14 预留空位',            en: '14 Reserved',               fallback: [],         heightRatio: 1.0 },
  { idx: 15, key: 'CREW',          zh: '15 载具/炮组乘员 (坐姿)', en: '15 Vehicle/Gun Crew (Sit)', fallback: [0, 1],     heightRatio: 0.85 },
];

/**
 * Resize an RGBA image cleanly using area-averaging (box filter) for crisp downscaling
 */
function resizeArea(src, sx0, sy0, sw, sh, dstW, dstH) {
  const out = new Uint8Array(dstW * dstH * 4);
  const rx = sw / dstW;
  const ry = sh / dstH;

  for (let dy = 0; dy < dstH; dy++) {
    const fy0 = sy0 + dy * ry;
    const fy1 = sy0 + (dy + 1) * ry;
    const yStart = Math.max(0, Math.floor(fy0));
    const yEnd = Math.min(src.height - 1, Math.ceil(fy1) - 1);

    for (let dx = 0; dx < dstW; dx++) {
      const fx0 = sx0 + dx * rx;
      const fx1 = sx0 + (dx + 1) * rx;
      const xStart = Math.max(0, Math.floor(fx0));
      const xEnd = Math.min(src.width - 1, Math.ceil(fx1) - 1);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let sumW = 0;

      for (let sy = yStart; sy <= yEnd; sy++) {
        const wy = Math.min(fy1, sy + 1) - Math.max(fy0, sy);
        if (wy <= 0) continue;
        for (let sx = xStart; sx <= xEnd; sx++) {
          const wx = Math.min(fx1, sx + 1) - Math.max(fx0, sx);
          if (wx <= 0) continue;
          const wt = wx * wy;
          const si = (sy * src.width + sx) * 4;
          const a = src.data[si + 3] / 255;
          sumR += src.data[si] * a * wt;
          sumG += src.data[si + 1] * a * wt;
          sumB += src.data[si + 2] * a * wt;
          sumA += a * wt;
          sumW += wt;
        }
      }

      const di = (dy * dstW + dx) * 4;
      if (sumA > 1e-4 && sumW > 0) {
        const outA = clamp(Math.round((sumA / sumW) * 255));
        out[di] = clamp(Math.round(sumR / sumA));
        out[di + 1] = clamp(Math.round(sumG / sumA));
        out[di + 2] = clamp(Math.round(sumB / sumA));
        out[di + 3] = outA;
      }
    }
  }
  return { width: dstW, height: dstH, data: out };
}

/**
 * Remove a solid/near-solid background via edge-connected BFS flood fill (magic wand from all 4 borders).
 * Automatically skips if corners are already transparent!
 */
export function removeSolidBackground(img, tolerance = 36) {
  const { width: w, height: h, data } = img;
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  let opaqueCorners = 0;
  let bgR = 0, bgG = 0, bgB = 0;
  for (const c of corners) {
    if (data[c + 3] > 200) {
      opaqueCorners++;
      bgR += data[c];
      bgG += data[c + 1];
      bgB += data[c + 2];
    }
  }
  if (opaqueCorners === 0) return img; // Already transparent!
  bgR /= opaqueCorners;
  bgG /= opaqueCorners;
  bgB /= opaqueCorners;

  const out = new Uint8Array(data);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;

  const tol2 = tolerance * tolerance * 3;
  const softTol2 = (tolerance + 20) * (tolerance + 20) * 3;

  const tryPush = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    const i = p * 4;
    if (out[i + 3] === 0) {
      visited[p] = 1;
      queue[tail++] = p;
      return;
    }
    const dr = out[i] - bgR;
    const dg = out[i + 1] - bgG;
    const db = out[i + 2] - bgB;
    if (dr * dr + dg * dg + db * db <= tol2) {
      visited[p] = 1;
      out[i + 3] = 0;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) { tryPush(x, 0); tryPush(x, h - 1); }
  for (let y = 0; y < h; y++) { tryPush(0, y); tryPush(w - 1, y); }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x + 1 < w) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y + 1 < h) tryPush(x, y + 1);
  }

  // Softly feather 1px fringe touching removed background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const i = p * 4;
      if (out[i + 3] === 0) continue;
      if (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) {
        const dr = out[i] - bgR;
        const dg = out[i + 1] - bgG;
        const db = out[i + 2] - bgB;
        const d2 = dr * dr + dg * dg + db * db;
        if (d2 <= softTol2) {
          const factor = clamp((d2 - tol2) / Math.max(1, softTol2 - tol2), 0.15, 1);
          out[i + 3] = Math.round(out[i + 3] * factor);
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * Split an existing 16-slot uniform_profile PNG (1024x110, 2048x220, or legacy 1024x220 row 0)
 * into individual per-slot RGBA images for selective editing / replacing WW2 leftover slots!
 */
export function splitProfileStrip(img) {
  checkProfile(img);
  const cols = 16;
  const slotW = Math.floor(img.width / cols);
  const slotH = img.height;
  const slots = {};
  for (let c = 0; c < cols; c++) {
    const data = new Uint8Array(slotW * slotH * 4);
    let vis = 0;
    for (let y = 0; y < slotH; y++) {
      const srcOff = (y * img.width + c * slotW) * 4;
      const dstOff = y * slotW * 4;
      data.set(img.data.subarray(srcOff, srcOff + slotW * 4), dstOff);
      for (let x = 0; x < slotW; x++) {
        if (data[dstOff + x * 4 + 3] > 20) vis++;
      }
    }
    if (vis >= 20) {
      slots[c] = { width: slotW, height: slotH, data };
    }
  }
  return slots;
}

/**
 * Normalize a single soldier frame into an exact (64*scale) x (110*scale) slot
 */
export function fitFrameToSlot(rawImg, opts = {}) {
  const img = opts.removeBg ? removeSolidBackground(rawImg, opts.bgTolerance ?? 36) : rawImg;
  const scale = opts.scale || 1;
  const slotW = 64 * scale;
  const slotH = 110 * scale;
  const heightRatio = opts.heightRatio ?? 1.0;
  const targetH = Math.round((opts.targetHeight ?? 99) * heightRatio * scale);
  const footY = Math.round((opts.footY ?? 107) * scale);
  const defringe = opts.defringe ?? true;

  // Find opaque bounding box
  let minX = img.width;
  let maxX = -1;
  let minY = img.height;
  let maxY = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const out = new Uint8Array(slotW * slotH * 4);
  if (maxX < minX || maxY < minY) return { width: slotW, height: slotH, data: out };

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;

  // Scale uniformly so height = targetH, clamping width to slotW - 2*scale
  const maxW = slotW - Math.max(2, Math.round(2 * scale));
  const ratio = Math.min(targetH / bh, maxW / bw);
  const dw = Math.max(1, Math.round(bw * ratio));
  const dh = Math.max(1, Math.round(bh * ratio));

  const resized = resizeArea(img, minX, minY, bw, bh, dw, dh);

  // Optional gentle white-halo defringe on semi-transparent edges
  if (defringe) {
    for (let i = 0; i < resized.data.length; i += 4) {
      const a = resized.data[i + 3];
      if (a > 0 && a < 210) {
        const r = resized.data[i];
        const g = resized.data[i + 1];
        const b = resized.data[i + 2];
        if (r > 215 && g > 215 && b > 215) {
          resized.data[i + 3] = Math.round(a * 0.25);
        }
      }
    }
  }

  const ox = Math.floor((slotW - dw) / 2);
  const oy = Math.max(0, footY - dh + 1);

  for (let y = 0; y < dh; y++) {
    const ty = oy + y;
    if (ty < 0 || ty >= slotH) continue;
    for (let x = 0; x < dw; x++) {
      const tx = ox + x;
      if (tx < 0 || tx >= slotW) continue;
      const si = (y * dw + x) * 4;
      const di = (ty * slotW + tx) * 4;
      out[di] = resized.data[si];
      out[di + 1] = resized.data[si + 1];
      out[di + 2] = resized.data[si + 2];
      out[di + 3] = resized.data[si + 3];
    }
  }
  return { width: slotW, height: slotH, data: out };
}

/**
 * Pack up to 16 slots into a complete uniform_profile_<code>.png (1024*scale x 110*scale)
 * @param {object} slotImages - map of slotIndex (0..15) => RGBA image
 * @param {object} opts - { scale: 1, targetHeight: 99, footY: 107, autoFill: true, defringe: true }
 */
export function packProfileStrip(slotImages, opts = {}) {
  const scale = opts.scale || 1;
  const slotW = 64 * scale;
  const slotH = 110 * scale;
  const W = slotW * 16;
  const H = slotH;
  const out = new Uint8Array(W * H * 4);
  const autoFill = opts.autoFill ?? true;
  const postureScale = opts.postureScale ?? true;

  // Normalize provided slots first (respecting kneeling Col 12 & seated Col 15 ratios when postureScale=true)
  const fitted = new Map();
  for (const [k, img] of Object.entries(slotImages || {})) {
    if (!img) continue;
    const idx = Number(k);
    if (idx >= 0 && idx < 16) {
      const hRatio = postureScale ? (PROFILE_SLOTS[idx]?.heightRatio ?? 1.0) : 1.0;
      fitted.set(idx, fitFrameToSlot(img, { ...opts, heightRatio: hRatio }));
    }
  }

  // Fill every slot (using fallback chain if autoFill enabled, keeping slots 13 & 14 empty per Firefight spec)
  const filledMap = {};
  for (const meta of PROFILE_SLOTS) {
    let chosen = fitted.get(meta.idx) || null;
    let sourceIdx = meta.idx;
    if (!chosen && autoFill && meta.fallback.length) {
      for (const fb of meta.fallback) {
        if (fitted.has(fb)) {
          chosen = fitted.get(fb);
          sourceIdx = fb;
          break;
        }
      }
    }
    if (!chosen) continue;
    filledMap[meta.idx] = sourceIdx;
    const x0 = meta.idx * slotW;
    for (let y = 0; y < slotH; y++) {
      const srcOff = y * slotW * 4;
      const dstOff = (y * W + x0) * 4;
      out.set(chosen.data.subarray(srcOff, srcOff + slotW * 4), dstOff);
    }
  }

  return { width: W, height: H, data: out, filledMap };
}
