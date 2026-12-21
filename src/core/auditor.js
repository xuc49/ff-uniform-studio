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
  if (w <= 0 || h <= 0) return { kind: 'unknown', cols: 0, rows: 0, scale: 1 };
  if (w % 1024 === 0 && h % 110 === 0 && w / 1024 === h / 110) return { kind: 'profile_new', cols: 16, rows: 1, scale: w / 1024 };
  if (w === 1024 && h === 220) return { kind: 'profile_legacy', cols: 16, rows: 2, scale: 1 };
  if (w % 448 === 0 && h % 110 === 0 && w / 448 === h / 110) return { kind: 'profile_inside_vehicle', cols: 7, rows: 1, scale: w / 448 };
  if (w % 384 === 0 && h % 320 === 0 && w / 384 === h / 320) return { kind: 'game_new', cols: 6, rows: 5, scale: w / 384 };
  if (w === 384 && h === 768) return { kind: 'game_legacy', cols: 6, rows: 12, scale: 1 };
  if (w === 700 && h === 100) return { kind: 'ranks', cols: 0, rows: 0, scale: 1 };
  if (w % 64 === 0 && h % 110 === 0 && w / 64 === h / 110) return { kind: 'profile_single', cols: 1, rows: 1, scale: w / 64 };
  if ((w === 60 || w === 68) && h === 110) return { kind: 'profile_single', cols: 1, rows: 1, scale: 1 };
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
  if (w === 60 && h === 110) issues.push({ level: 'warn', code: 'CHECK_OVERRIDE', msg: '特殊单格尺寸，请核对目标版本 / Check profile override' });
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
  return summarizeReports(reports);
}

export function failedReport(name, error) {
  return { name, kind: 'unreadable', issues: [{ level: 'error', code: 'DECODE_FAILED',
    msg: '无法读取 / Decode failed: ' + (error?.message || name) }] };
}

export function summarizeReports(reports) {
  const byHash = new Map();
  for (const r of reports) {
    if (!r.hash) continue;
    const key = `${r.width}x${r.height}:${r.hash}`;
    const arr = byHash.get(key) || [];
    arr.push(r.name);
    byHash.set(key, arr);
  }
  const duplicateGroups = [...byHash.values()].filter((g) => g.length > 1);
  const errors = reports.reduce((s, r) => s + r.issues.filter((i) => i.level === 'error').length, 0);
  const warnings = reports.reduce((s, r) => s + r.issues.filter((i) => i.level === 'warn').length, 0);
  return {
    total: reports.length,
    failed: reports.filter(r => r.kind === 'unreadable').length,
    errors,
    warnings,
    duplicateGroups,
    reports,
  };
}

/**
 * Cross-reference audit between Mod/Data/*.txt files and Uniforms PNG paths!
 * Catches missing <uniform> folders, missing WEAPON_NONE / WEAPON_RIFLE / uniform_profile,
 * missing <uniform_profile> / <uniform_game> files (e.g. forgotten ".png"), and unused orphan assets.
 * @param {Array<{ name: string, text: string }>} txtEntries
 * @param {string[]} pngPaths - relative paths under Uniforms/ (e.g. "uniform_pak/uniform_profile_pak.png" or "01p.png")
 */
export function auditModReferences(txtEntries, pngPaths, basePaths = null) {
  const normalize = p => p.replace(/\\/g, '/').replace(/^(?:.*\/)?Uniforms\//i, '');
  const normPngs = pngPaths.map(normalize);
  const local = new Set(normPngs);
  const pngSet = new Set([...normPngs, ...(basePaths || []).map(normalize)]);
  const fallback = new Set();
  function exists(p) {
    if (!pngSet.has(p)) return false;
    if (!local.has(p)) fallback.add(p);
    return true;
  }
  const pngLower = new Map([...pngSet].map((p) => [p.toLowerCase(), p]));
  const directories = paths => new Set(paths.filter(p => p.includes('/')).map(p => p.split('/')[0]));
  const folders = directories([...pngSet]);
  const folderLower = new Map([...folders].map(k => [k.toLowerCase(), k]));
  const refs = { uniform: new Map(), uniform_profile: new Map(), uniform_game: new Map(), uniform_ranks: new Map() };

  const rifles = new Map();
  const coveredRifles = [];
  for (const entry of txtEntries || []) {
    const text = entry.text.replace(/\/\/[^\r\n]*/g, '').replace(/<comment>[\s\S]*?<\/comment>/gi, '');
    // Only infer weapon use when the whole file names one uniform.
    const codes = new Set([...text.matchAll(/<uniform>([^<\r\n]+)<\/uniform>/gi)].map(m=>m[1].trim()));
    const types = new Set();
    for (const block of text.matchAll(/<weapon>([\s\S]*?)<\/weapon>/gi)) {
      for (const m of block[1].matchAll(/<type>\s*(WEAPON_RIFLE(?:_[A-Z0-9_]+)?)\s*<\/type>/gi))
        types.add(m[1]);
    }
    for (const code of codes) {
      if (!rifles.has(code)) rifles.set(code,new Set());
      const wanted = rifles.get(code);
      if (codes.size !== 1 || !types.size) wanted.add('WEAPON_RIFLE');
      else for (const t of types) wanted.add(t);
    }
    for (const tag of Object.keys(refs)) {
      const re = new RegExp(`<${tag}>([^<\\r\\n]+)</${tag}>`, 'gi');
      let m;
      while ((m = re.exec(text)) !== null) {
        const val = m[1].trim();
        if (!refs[tag].has(val)) refs[tag].set(val, []);
        refs[tag].get(val).push(entry.name);
      }
    }
  }

  const issues = [];
  const usedFoldersLower = new Set();
  const usedFilesLower = new Set();

  // Check <uniform> folders and essential files inside
  for (const [code, users] of refs.uniform.entries()) {
    const expectedFolder = `uniform_${code}`;
    usedFoldersLower.add(expectedFolder.toLowerCase());
    if (!folders.has(expectedFolder)) {
      if (folderLower.has(expectedFolder.toLowerCase())) {
        issues.push({
          level: 'warn',
          code: 'CASE_MISMATCH',
          msg: `<uniform>${code}</uniform> 大小写不匹配（实际为 ${folderLower.get(expectedFolder.toLowerCase())}），影响 ${users.length} 个编制`,
        });
      } else {
        issues.push({
          level: 'error',
          code: 'MISSING_UNIFORM_FOLDER',
          msg: `缺失制服目录 ${expectedFolder}/（被 ${users.slice(0, 3).join(', ')} 等 ${users.length} 个编制引用）`,
        });
      }
      continue;
    }
    const has = file => exists(expectedFolder + '/' + file);
    const hasProf = has(`uniform_profile_${code}.png`);
    const hasNone = has(`uniform_game_${code}_WEAPON_NONE.png`);
    const hasRifle = has(`uniform_game_${code}_WEAPON_RIFLE.png`);
    if (!hasProf) issues.push({ level: 'error', code: 'MISSING_PROFILE', msg: `${expectedFolder}/ 缺少 uniform_profile_${code}.png` });
    if (!hasNone) issues.push({ level: 'warn', code: 'MISSING_NONE', msg: `${expectedFolder}/ 缺少 uniform_game_${code}_WEAPON_NONE.png` });
    if (!hasRifle) {
      const missing = [];
      for (const type of rifles.get(code) || ['WEAPON_RIFLE']) {
        if (has(`uniform_game_${code}_${type}.png`)) coveredRifles.push({code,type});
        else missing.push(type);
      }
      if (missing.length) issues.push({level:'warn', code:'MISSING_RIFLE',
        msg: `${expectedFolder}/ 缺通用步枪表，待核对 / Check ${missing.join(', ')}`});
    }
  }

  // Check root legacy refs (<uniform_profile>, <uniform_game>, <uniform_ranks>)
  for (const tag of ['uniform_profile', 'uniform_game', 'uniform_ranks']) {
    for (const [fn, users] of refs[tag].entries()) {
      usedFilesLower.add(fn.toLowerCase());
      if (!exists(fn)) {
        const withPng = `${fn}.png`;
        if (exists(withPng)) {
          issues.push({
            level: 'error',
            code: 'MISSING_EXT',
            msg: `<${tag}>${fn}</${tag}> 漏写 .png 后缀（实际文件为 ${withPng}，影响 ${users.slice(0, 2).join(', ')}）`,
          });
          usedFilesLower.add(withPng.toLowerCase());
        } else if (pngLower.has(fn.toLowerCase())) {
          issues.push({ level: 'warn', code: 'CASE_MISMATCH', msg: `<${tag}>${fn}</${tag}> 大小写不匹配` });
        } else {
          issues.push({
            level: 'error',
            code: 'MISSING_FILE',
            msg: `<${tag}>${fn}</${tag}> 文件不存在（影响 ${users.slice(0, 2).join(', ')} 等 ${users.length} 个编制）`,
          });
        }
      }
    }
  }

  // Detect orphan folders & root files
  const modDirs = directories(normPngs);
  const orphanFolders = [...modDirs].filter((f) => !usedFoldersLower.has(f.toLowerCase()));
  const orphanRoots = normPngs.filter((p) => !p.includes('/') && !usedFilesLower.has(p.toLowerCase()));

  for (const issue of issues) {
    if (!basePaths && ['MISSING_UNIFORM_FOLDER','MISSING_FILE','MISSING_PROFILE','MISSING_NONE','MISSING_RIFLE'].includes(issue.code)) {
      issue.level = 'warn';
      issue.msg += '（未提供基础目录，待核对 / Base not supplied）';
    }
  }
  return {
    fallback: [...fallback],
    coveredRifles,
    txtCount: (txtEntries || []).length,
    referencedUniforms: refs.uniform.size,
    issues,
    orphanFolders,
    orphanRoots,
  };
}
