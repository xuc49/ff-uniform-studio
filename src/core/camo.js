// Universal 3-mode Camouflage Engine:
// 1) Procedural camo (dapple / digital / stripe / solid) with 2-5 colors
// 2) Seamless custom camo PNG texture tiling in soldier-local coordinates
// 3) Automatic color palette extraction from any reference side-profile image

import { clamp, hexToRgb, rgbToHex, rgbToHsv } from './color.js';

export const CAMO_PRESETS = {
  arid_digital: {
    nameZh: '荒漠干旱数码迷彩',
    nameEn: 'Arid Desert Dapple',
    pattern: 'dapple',
    scale: 2.2,
    colors: ['#a68658', '#8a6c44', '#684b2d', '#62633a', '#42301e'],
    weights: [0.34, 0.24, 0.20, 0.14, 0.08],
    helmetBoost: 1.09,
    webbing: '#6e6040',
    boots: '#242528',
    skin: '#a2704c',
  },
  woodland_m81: {
    nameZh: '四色林地迷彩',
    nameEn: '4-Color Woodland',
    pattern: 'dapple',
    scale: 2.7,
    colors: ['#5c6d42', '#465433', '#7a6544', '#4e3b27', '#262922'],
    weights: [0.34, 0.24, 0.18, 0.14, 0.10],
    helmetBoost: 1.06,
    webbing: '#4d553a',
    boots: '#202123',
    skin: '#b88668',
  },
  desert_3color: {
    nameZh: '三色沙漠迷彩',
    nameEn: '3-Color Desert',
    pattern: 'stripe',
    scale: 3.1,
    colors: ['#ccb58d', '#b89f76', '#8d714f', '#6b5338', '#d7c4a0'],
    weights: [0.42, 0.26, 0.16, 0.08, 0.08],
    helmetBoost: 1.05,
    webbing: '#8c7a56',
    boots: '#6c5a42',
    skin: '#b88668',
  },
  solid_olive: {
    nameZh: '纯色橄榄军绿',
    nameEn: 'Solid Olive Drab',
    pattern: 'solid',
    scale: 2.5,
    colors: ['#6b734b', '#626a44', '#58603d', '#737b52', '#525938'],
    weights: [0.45, 0.25, 0.15, 0.10, 0.05],
    helmetBoost: 1.04,
    webbing: '#59543c',
    boots: '#222224',
    skin: '#b88668',
  },
  solid_khaki: {
    nameZh: '纯色土黄/卡其',
    nameEn: 'Solid Khaki / Tan',
    pattern: 'solid',
    scale: 2.5,
    colors: ['#a89162', '#9b8457', '#8e784d', '#b49d6e', '#826d45'],
    weights: [0.45, 0.25, 0.15, 0.10, 0.05],
    helmetBoost: 0.94,
    webbing: '#6a5838',
    boots: '#222224',
    skin: '#b88668',
  },
  berezka_leaf: {
    nameZh: '浅叶斑点迷彩',
    nameEn: 'Pixelated Leaf Pattern',
    pattern: 'digital',
    scale: 1.9,
    colors: ['#4f623c', '#5a6e45', '#c8c49a', '#3d4c2f', '#b5b084'],
    weights: [0.42, 0.26, 0.14, 0.12, 0.06],
    helmetBoost: 1.06,
    webbing: '#6b5c3e',
    boots: '#222224',
    skin: '#b88668',
  },
  flecktarn: {
    nameZh: '五色丛林斑点迷彩',
    nameEn: '5-Color Forest Speckle',
    pattern: 'digital',
    scale: 1.7,
    colors: ['#566144', '#6b7752', '#7a5438', '#3c4530', '#272924'],
    weights: [0.30, 0.24, 0.18, 0.16, 0.12],
    helmetBoost: 1.08,
    webbing: '#4d5440',
    boots: '#202123',
    skin: '#be8e72',
  },
  urban_gray: {
    nameZh: '城市灰蓝数码迷彩',
    nameEn: 'Urban Slate Digital',
    pattern: 'digital',
    scale: 1.8,
    colors: ['#67707a', '#535b64', '#86909a', '#3b424a', '#262b31'],
    weights: [0.34, 0.26, 0.18, 0.14, 0.08],
    helmetBoost: 1.05,
    webbing: '#353a40',
    boots: '#1c1e22',
    skin: '#b88668',
  },
  winter_snow: {
    nameZh: '雪地冬装迷彩',
    nameEn: 'Winter Snow Camo',
    pattern: 'dapple',
    scale: 2.8,
    colors: ['#d6dce0', '#c4ccd2', '#aeb7be', '#7b858c', '#e6eaed'],
    weights: [0.44, 0.26, 0.14, 0.08, 0.08],
    helmetBoost: 1.02,
    webbing: '#62686b',
    boots: '#282a2e',
    skin: '#be8e72',
  },
  field_moss: {
    nameZh: '野外 · 苔绿', nameEn: 'Field · Moss',
    pattern: 'solid', scale: 2.2, seed: 41,
    colors: ['#657657', '#4c5d46'],
    skin: '#a87452', helmetBoost: 1.06, helmetColor: '#48533a', boots: '#29281e', webbing: '#514833',
  },
  field_spruce: {
    nameZh: '野外 · 松林', nameEn: 'Field · Spruce',
    pattern: 'dapple', scale: 3.1, seed: 105,
    colors: ['#8d9162', '#465737', '#67693e', '#453729', '#222c28'],
    skin: '#a87452', helmetBoost: 1.06, boots: '#251f1e', webbing: '#68553c',
  },
  field_reed: {
    nameZh: '野外 · 芦苇', nameEn: 'Field · Reed',
    pattern: 'stripe', scale: 3.5, seed: 37,
    colors: ['#978852', '#525b39', '#797244', '#493b2d', '#292e23'],
    skin: '#a87452', helmetBoost: 1.06, helmetColor: '#696c40', pantsColor: '#555936', boots: '#292619', webbing: '#443923',
  },
  field_clay: {
    nameZh: '野外 · 陶沙', nameEn: 'Field · Clay',
    pattern: 'dapple', scale: 3.8, seed: 276,
    colors: ['#c1a478', '#9d7955', '#cdb991', '#816343', '#a58f67'],
    skin: '#a87452', helmetBoost: 1.06, helmetColor: '#b3976b', pantsColor: '#947753', boots: '#534435', webbing: '#7c634b',
  },
  field_slate: {
    nameZh: '野外 · 石板', nameEn: 'Field · Slate',
    pattern: 'digital', scale: 2.4, seed: 190,
    colors: ['#788388', '#3f5055', '#577073', '#26333c', '#9b9d93'],
    skin: '#a87452', helmetBoost: 1.06, helmetColor: '#46535d', pantsColor: '#3d474f', boots: '#1b2327', webbing: '#2c3e40',
  },
  field_rime: {
    nameZh: '野外 · 雾凇', nameEn: 'Field · Frost',
    pattern: 'digital', scale: 3.2, seed: 83,
    colors: ['#a4b1bb', '#d2d6d0', '#bcc5c6', '#76858a', '#515960'],
    skin: '#a87452', helmetBoost: 1.06, helmetColor: '#aeb9bc', pantsColor: '#626e72', boots: '#2e363b', webbing: '#525c60',
  },
};

export const SKIN_PRESETS = {
  light: '#c9977a',
  medium: '#b48060',
  south_asian: '#a2704c',
  tan: '#8c5d3c',
  deep: '#634029',
};

function hash2(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y, scale, seed) {
  const s = Math.max(0.5, scale);
  const fx = x / s;
  const fy = y / s;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a * (1 - sx) * (1 - sy) + b * sx * (1 - sy) + c * (1 - sx) * sy + d * sx * sy;
}

/**
 * Creates a fast camo sampler function (lx, ly, isHelmet) => [r, g, b]
 * @param {object} camoCfg
 *   - mode: 'procedural' | 'texture'
 *   - pattern: 'dapple' | 'digital' | 'stripe' | 'solid'
 *   - colors: string[] (hex)
 *   - weights?: number[]
 *   - scale?: number
 *   - seed?: number
 *   - helmetBoost?: number
 *   - helmetColor?: string | null (optional solid helmet override)
 *   - texture?: { width, height, data: Uint8Array } (for mode === 'texture')
 *   - textureScale?: number
 */
export function createCamoSampler(camoCfg = {}) {
  const mode = camoCfg.mode === 'texture' && camoCfg.texture ? 'texture' : 'procedural';
  const helmetBoost = camoCfg.helmetBoost ?? 1.06;
  const helmetSolid = camoCfg.helmetColor ? hexToRgb(camoCfg.helmetColor) : null;
  const seed = (camoCfg.seed ?? 101) | 0;

  if (mode === 'texture') {
    const tex = camoCfg.texture;
    const tScale = Math.max(0.25, camoCfg.textureScale ?? 1.0);
    return (lx, ly, isHelmet = false) => {
      if (isHelmet && helmetSolid) return helmetSolid;
      const tx = ((Math.floor(lx * tScale) % tex.width) + tex.width) % tex.width;
      const ty = ((Math.floor(ly * tScale) % tex.height) + tex.height) % tex.height;
      const i = (ty * tex.width + tx) * 4;
      const r = tex.data[i];
      const g = tex.data[i + 1];
      const b = tex.data[i + 2];
      if (isHelmet) {
        return [clamp(r * helmetBoost), clamp(g * helmetBoost), clamp(b * helmetBoost)];
      }
      return [r, g, b];
    };
  }

  const rawColors = (camoCfg.colors && camoCfg.colors.length ? camoCfg.colors : CAMO_PRESETS.arid_digital.colors).map(hexToRgb);
  const n = rawColors.length;
  const weights =
    camoCfg.weights && camoCfg.weights.length === n
      ? camoCfg.weights
      : rawColors.map((_, i) => (i === 0 ? 0.36 : 0.64 / Math.max(1, n - 1)));
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const cdf = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += weights[i] / totalW;
    cdf.push(acc);
  }
  cdf[n - 1] = 1.01;

  const pattern = camoCfg.pattern || 'dapple';
  const scale = Math.max(0.8, camoCfg.scale ?? 2.2);

  return (lx, ly, isHelmet = false) => {
    if (isHelmet && helmetSolid) return helmetSolid;
    let v = 0;
    if (pattern === 'solid') {
      v = valueNoise(lx, ly, scale * 2, seed) * 0.45 + hash2(Math.round(lx), Math.round(ly), seed + 7) * 0.15;
      // Keep mostly color[0] with subtle fabric grain from color[1]
      const c0 = rawColors[0];
      const c1 = rawColors[1] || c0;
      const t = clamp(v * 0.5, 0, 0.4);
      const r = c0[0] * (1 - t) + c1[0] * t;
      const g = c0[1] * (1 - t) + c1[1] * t;
      const b = c0[2] * (1 - t) + c1[2] * t;
      return isHelmet ? [clamp(r * helmetBoost), clamp(g * helmetBoost), clamp(b * helmetBoost)] : [r, g, b];
    } else if (pattern === 'digital') {
      const qx = Math.floor(lx / Math.max(1, scale * 0.7));
      const qy = Math.floor(ly / Math.max(1, scale * 0.7));
      const n1 = valueNoise(qx, qy, 1.8, seed);
      const n2 = hash2(qx, qy, seed + 31);
      v = n1 * 0.62 + n2 * 0.38;
    } else if (pattern === 'stripe') {
      // Diagonal tiger/desert wave stripes
      const u = lx * 0.78 + ly * 0.62;
      const w = -lx * 0.35 + ly * 0.92;
      const n1 = valueNoise(u, w * 0.55, scale, seed);
      const n2 = valueNoise(lx + 11, ly - 7, scale * 0.65, seed + 53);
      v = n1 * 0.72 + n2 * 0.28;
    } else {
      // Default organic dapple (woodland / arid / fleck)
      const n1 = valueNoise(lx, ly, scale, seed);
      const n2 = valueNoise(lx + 17, ly - 11, scale * 0.62, seed + 101);
      const n3 = hash2(Math.round(lx), Math.round(ly), seed + 211);
      v = n1 * 0.56 + n2 * 0.30 + n3 * 0.14;
    }

    // Invert order slightly so dominant base sits in mid-high range
    let chosen = rawColors[0];
    for (let i = 0; i < n; i++) {
      if (v <= cdf[i]) {
        chosen = rawColors[i];
        break;
      }
    }
    if (isHelmet) {
      return [
        clamp(chosen[0] * helmetBoost),
        clamp(chosen[1] * helmetBoost),
        clamp(chosen[2] * helmetBoost),
      ];
    }
    return chosen;
  };
}

/**
 * Extract 5 representative uniform colors + average helmet & skin colors from a side-profile sprite
 * (Works on full 1024x110 strip or any single-soldier RGBA image)
 */
export function extractPaletteFromProfile(img) {
  // Use first populated 64x110 slot if strip, else full image
  const isStrip = img.width >= 128 && img.height === 110;
  let x0 = 0;
  let sw = img.width;
  const sh = img.height;
  if (isStrip) {
    sw = 64;
    for (let c = 0; c < Math.floor(img.width / 64); c++) {
      let cnt = 0;
      for (let y = 0; y < sh; y += 3) {
        for (let x = 0; x < 64; x += 3) {
          if (img.data[(y * img.width + c * 64 + x) * 4 + 3] > 180) cnt++;
        }
      }
      if (cnt > 25) {
        x0 = c * 64;
        break;
      }
    }
  }

  // Find vertical bounding box of soldier
  let minY = sh;
  let maxY = 0;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (img.data[(y * img.width + x0 + x) * 4 + 3] > 180) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const h = Math.max(1, maxY - minY + 1);

  const bins = new Map();
  const skinPx = [];
  const helmetPx = [];

  for (let y = minY; y <= maxY; y++) {
    const ry = (y - minY) / h;
    for (let x = 0; x < sw; x++) {
      const i = (y * img.width + x0 + x) * 4;
      if (img.data[i + 3] < 230) continue;
      const r = img.data[i];
      const g = img.data[i + 1];
      const b = img.data[i + 2];
      const [hue, sat, val] = rgbToHsv(r, g, b);

      // Top 12%: helmet
      if (ry < 0.13 && val > 0.15) {
        helmetPx.push([r, g, b]);
      }
      // Head/face region 13%-24%: skin
      else if (ry >= 0.12 && ry <= 0.25 && hue >= 8 && hue <= 34 && sat >= 0.22 && val >= 0.35 && r - b > 18) {
        skinPx.push([r, g, b]);
      }
      // Torso & trousers (30%-82%): uniform cloth (skip very dark boots/gunmetal)
      else if (ry >= 0.30 && ry <= 0.82 && val >= 0.18 && val <= 0.92) {
        const key = `${(r >> 4) << 4},${(g >> 4) << 4},${(b >> 4) << 4}`;
        const prev = bins.get(key) || { r: 0, g: 0, b: 0, n: 0 };
        prev.r += r;
        prev.g += g;
        prev.b += b;
        prev.n++;
        bins.set(key, prev);
      }
    }
  }

  // Pick 5 well-separated dominant uniform clusters
  const sorted = [...bins.values()].sort((a, b) => b.n - a.n);
  const picked = [];
  for (const c of sorted) {
    const rgb = [c.r / c.n, c.g / c.n, c.b / c.n];
    const tooClose = picked.some(
      (p) => Math.hypot(p.rgb[0] - rgb[0], p.rgb[1] - rgb[1], p.rgb[2] - rgb[2]) < 24
    );
    if (!tooClose) picked.push({ rgb, n: c.n });
    if (picked.length >= 5) break;
  }
  while (picked.length < 5 && picked.length > 0) {
    picked.push(picked[picked.length - 1]);
  }
  const colors = picked.length
    ? picked.map((p) => rgbToHex(p.rgb[0], p.rgb[1], p.rgb[2]))
    : [...CAMO_PRESETS.arid_digital.colors];

  const avg = (arr, fallback) => {
    if (!arr.length) return fallback;
    const s = arr.reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]);
    return rgbToHex(s[0] / arr.length, s[1] / arr.length, s[2] / arr.length);
  };

  // Estimate helmet brightness ratio vs uniform
  const uniAvgL = picked.length
    ? picked.reduce((s, p) => s + (0.299 * p.rgb[0] + 0.587 * p.rgb[1] + 0.114 * p.rgb[2]), 0) / picked.length
    : 110;
  const helmAvgL = helmetPx.length
    ? helmetPx.reduce((s, p) => s + (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]), 0) / helmetPx.length
    : uniAvgL * 1.06;

  return {
    colors,
    helmetBoost: Number(clamp(helmAvgL / Math.max(40, uniAvgL), 0.78, 1.28).toFixed(2)),
    skin: avg(skinPx, '#b48060'),
    helmetSample: avg(helmetPx, colors[0]),
  };
}
