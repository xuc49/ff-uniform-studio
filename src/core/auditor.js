// Universal Firefight Infantry Sprite Auditor (Browser + Node)
// Checks dimensions, transparency, opaque corners, white-halo fringes, cell boundary clipping,
// empty animation frames, naming typos, and exact duplicates.

function fnv1aHash(bytes) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i];
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
}

export function detectSpriteKind(w, h) {
  if (w % 1024 === 0 && h % 110 === 0 && w / 1024 === h / 110) return { kind: 'profile_new', cols: 16, rows: 1, scale: w / 1024 };
  if (w === 1024 && h === 220) return { kind: 'profile_legacy', cols: 16, rows: 2, scale: 1 };
  if (w % 384 === 0 && h % 320 === 0 && w / 384 === h / 320) return { kind: 'game_new', cols: 6, rows: 5, scale: w / 384 };
  if (w === 384 && h === 768) return { kind: 'game_legacy', cols: 6, rows: 12, scale: 1 };
  if (w === 700 && h === 100) return { kind: 'ranks', cols: 0, rows: 0, scale: 1 };
  if (w === 64 && h === 110) return { kind: 'profile_single', cols: 1, rows: 1, scale: 1 };
  return { kind: 'unknown', cols: 0, rows: 0, scale: 1 };
}

export function auditSpriteImage(name, img) {
  const { width: w, height: h, data } = img;
  const info = detectSpriteKind(w, h);
  const issues = [];

  // Naming typo heuristics
  const base = name.split('/').pop();
  if (/unmiorm|unmrorm|WEAPON_WEAPON|\.png\.png/i.test(base)) {
    issues.push({ level: 'error', code: 'NAME_TYPO', msg: `疑似拼写错误 / Filename typo: ${base}` });
  }
  if (/[\u4e00-\u9fa5]/.test(base)) {
    issues.push({ level: 'warn', code: 'NON_ASCII_NAME', msg: `含中文文件名（引擎可能无法识别）/ Non-ASCII filename: ${base}` });
  }
  if (info.kind === 'unknown') {
    issues.push({ level: 'error', code: 'BAD_DIM', msg: `非标准尺寸 / Non-standard size: ${w}x${h}` });
  }

  // Pixel audit
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  let opaqueCorners = 0;
  for (const c of corners) if (data[c + 3] > 20) opaqueCorners++;
  if (opaqueCorners > 0) {
    issues.push({ level: 'error', code: 'OPAQUE_BG', msg: `四角不透明（背景未抠净）/ Opaque corners (${opaqueCorners}/4)` });
  }

  let visiblePx = 0;
  let whiteFringePx = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a > 0) {
      visiblePx++;
      if (a >= 15 && a <= 230 && data[i] >= 210 && data[i + 1] >= 210 && data[i + 2] >= 210) {
        whiteFringePx++;
      }
    }
  }

  if (visiblePx < 50) {
    issues.push({ level: 'error', code: 'EMPTY_IMG', msg: '图像几乎全空 / Nearly empty image' });
  }
  if (whiteFringePx > 50 * info.scale * info.scale) {
    issues.push({ level: 'warn', code: 'WHITE_HALO', msg: `边缘白边杂点偏多 / White halo pixels: ${whiteFringePx}` });
  }

  // Grid check
  let populatedCells = 0;
  let clippedCells = 0;
  let clipPixels = 0;
  const heights = [];
  const footYs = [];

  if (info.cols > 0) {
    const cellW = Math.floor(w / info.cols);
    const cellH = Math.floor(h / info.rows);
    for (let r = 0; r < info.rows; r++) {
      for (let c = 0; c < info.cols; c++) {
        let minY = cellH;
        let maxY = -1;
        let vis = 0;
        let edge = 0;
        for (let dy = 0; dy < cellH; dy++) {
          for (let dx = 0; dx < cellW; dx++) {
            const a = data[((r * cellH + dy) * w + (c * cellW + dx)) * 4 + 3];
            if (a > 20) {
              vis++;
              if (dy < minY) minY = dy;
              if (dy > maxY) maxY = dy;
              if (dx === 0 || dx === cellW - 1 || dy === 0 || dy === cellH - 1) edge++;
            }
          }
        }
        if (vis >= 15) {
          populatedCells++;
          heights.push(maxY - minY + 1);
          footYs.push(maxY);
          if (edge >= 5) {
            clippedCells++;
            clipPixels += edge;
          }
        }
      }
    }
    if (info.kind === 'game_new' && populatedCells < 30) {
      issues.push({ level: 'error', code: 'MISSING_FRAMES', msg: `俯视图缺帧 (${populatedCells}/30) / Missing frames` });
    }
    if (info.kind === 'game_new' && clippedCells > 0) {
      issues.push({ level: 'warn', code: 'CELL_CLIP', msg: `帧边缘越界裁切 (${clippedCells} 格) / Frame clipping` });
    }
    if (info.kind === 'profile_new' && clipPixels > 120 * info.scale) {
      issues.push({ level: 'warn', code: 'PROFILE_CLIP', msg: `侧视图边界裁切偏重 (${clipPixels}px) / Heavy border clipping` });
    }
  }

  const avgH = heights.length ? +(heights.reduce((a, b) => a + b, 0) / heights.length).toFixed(1) : 0;
  const avgFootY = footYs.length ? +(footYs.reduce((a, b) => a + b, 0) / footYs.length).toFixed(1) : 0;

  return {
    name,
    width: w,
    height: h,
    kind: info.kind,
    scale: info.scale,
    populatedCells,
    totalCells: info.cols * info.rows,
    avgH,
    avgFootY,
    whiteFringePx,
    clippedCells,
    clipPixels,
    opaqueCorners,
    hash: fnv1aHash(data),
    issues,
  };
}

export function auditBatch(entries) {
  const reports = entries.map((e) => auditSpriteImage(e.name, e.img));
  const byHash = new Map();
  for (const r of reports) {
    const arr = byHash.get(r.hash) || [];
    arr.push(r.name);
    byHash.set(r.hash, arr);
  }
  const duplicateGroups = [...byHash.values()].filter((g) => g.length > 1);
  const errors = reports.reduce((s, r) => s + r.issues.filter((i) => i.level === 'error').length, 0);
  const warnings = reports.reduce((s, r) => s + r.issues.filter((i) => i.level === 'warn').length, 0);
  return {
    total: reports.length,
    errors,
    warnings,
    duplicateGroups,
    reports,
  };
}
