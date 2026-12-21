// FF-Uniform-Studio Interactive Web Application (Zero-dependency ES Module)
import { CAMO_PRESETS, extractPaletteFromProfile } from '../core/camo.js';
import { redressFlat, redressMasked, WEAPON_STYLES } from '../core/redress.js';
import { extractWeaponDiff } from '../core/weapon-diff.js';
import { PROFILE_SLOTS, packProfileStrip } from '../core/profile-packer.js';
import { auditBatch } from '../core/auditor.js';
import { buildZip } from '../core/zip.js';
import { generateCC0DemoTemplate } from '../core/demo-template.js';
import { fileToRgba, rgbaToPngBytes, downloadBytes, blitRgbaToCanvas } from './canvas-io.js';

const I18N = {
  zh: {
    subtitle: '开源通用步兵贴图工坊 · 双管线 (扁平 / Blender 无损)',
    loadDemo1x: '⚡ 加载 CC0 演示底模 (1×)',
    loadDemo2x: '✨ 高清演示 (2×)',
    tabStudio: '1. 俯视图工坊',
    tabWeapon: '2. 武器差分提取',
    tabProfile: '3. 侧视 16 格装配',
    tabAudit: '4. Mod 贴图体检',
    secPipeline: '输入管线与底模',
    modeB: '模式 B：Blender 无损',
    modeA: '模式 A：传统扁平',
    unitCode: '制服代号 (uniform_代号)',
    activeWeapon: '当前预览武器',
    modeBHint: '模式 B 无损直通：上传 3D 渲染灰阶图 + 纯色 mask_id.png + 独立武器层（支持 1×/2×/4× 任意倍率）',
    modeAHint: '模式 A 扁平自动分区：导入任意标准 6×5 扁平表（NONE 为必需，其余武器自动差分分离）',
    weaponGray: '当前武器 gray.png',
    weaponMask: '当前武器 mask.png',
    flatWeaponFile: '当前武器表 .png',
    secCamo: '迷彩与涂装系统',
    pickFromProfile: '🎨 从侧视图自动吸色',
    camoPreset: '预设迷彩',
    camoMode: '迷彩来源',
    camoProc: '程序迷彩 (5色可调)',
    camoTex: '自定义无缝迷彩 PNG',
    camoPattern: '斑块形态',
    camoScale: '斑块尺度',
    uploadCamoTex: '上传无缝迷彩 PNG',
    texScale: '贴图缩放',
    secGear: '头盔 · 装具 · 肤色 · 枪械配色',
    helmetBoost: '头盔迷彩提亮',
    solidHelmet: '纯色头盔覆盖',
    webbing: '装具/背心',
    skin: '肤色',
    boots: '靴子',
    patch: '臂章色',
    weaponStyle: '武器配色风格',
    wMetal: '金属',
    wFurn: '护木/托',
    exportCur: '导出当前透明 PNG',
    exportZip: '📦 一键导出全套 ZIP',
    copyJson: '复制 JSON 配方',
    liveAnim: '实时战场动画预览',
    row0: 'Row 0 死亡',
    row1: 'Row 1 投降/受击',
    row2: 'Row 2 匍匐',
    row3: 'Row 3 起身/瞄准',
    row4: 'Row 4 站姿行走',
    fullSheet: '完整 30 帧切片表预览',
    wExtTitle: '便携武器差分提取器',
    wExtHint: '上传任意带武器的 30 帧表（WEAPON_X.png）与对应的空手表（WEAPON_NONE.png），自动抠出纯武器层与自动标注的 mask_id。',
    runExtract: '提取武器层',
    profTitle: '侧视图 16 槽位自动装配器 (1024×110)',
    profHint: '拖入任意尺寸透明底高清单帧，自动去白边、统一身高、锁死脚底基线 Y=107，并智能填满空缺槽位，彻底杜绝二战原版底图残留。',
    exportProf: '导出 uniform_profile.png',
    autoFill: '智能补齐未传槽位（防二战穿帮）',
    defringe: '自动清理半透明白边',
    profPreview: '成品 16 格预览 (1024×110)',
    auditTitle: 'Mod 步兵贴图一键体检器',
    auditHint: '多选任意步兵 PNG 文件，自动核查尺寸规范、透明底、白边杂点、帧越界裁切、缺帧、拼写错误与重复文件。',
    selectAuditFiles: '📂 选择 PNG 批量体检',
  },
  en: {
    subtitle: 'Open-Source Universal Infantry Sprite Studio · Dual Pipeline (Flat / Blender Lossless)',
    loadDemo1x: '⚡ Load CC0 Demo (1×)',
    loadDemo2x: '✨ HD Demo (2×)',
    tabStudio: '1. Top-Down Studio',
    tabWeapon: '2. Weapon Extractor',
    tabProfile: '3. 16-Slot Profile',
    tabAudit: '4. Mod Auditor',
    secPipeline: 'Pipeline & Base Template',
    modeB: 'Mode B: Blender Lossless',
    modeA: 'Mode A: Flat Template',
    unitCode: 'Uniform Code (uniform_<code>)',
    activeWeapon: 'Active Preview Weapon',
    modeBHint: 'Mode B Lossless: upload 3D base_gray.png + pure-color mask_id.png + weapon layers (supports 1×/2×/4×).',
    modeAHint: 'Mode A Auto-Segment: upload standard 6×5 flat sheets (NONE required; weapons auto-diffed).',
    weaponGray: 'Active Weapon gray.png',
    weaponMask: 'Active Weapon mask.png',
    flatWeaponFile: 'Active Weapon Sheet .png',
    secCamo: 'Camouflage & Painting',
    pickFromProfile: '🎨 Auto-Sample Profile',
    camoPreset: 'Camo Preset',
    camoMode: 'Camo Source',
    camoProc: 'Procedural (5 Colors)',
    camoTex: 'Custom Seamless PNG',
    camoPattern: 'Pattern Style',
    camoScale: 'Patch Scale',
    uploadCamoTex: 'Upload Seamless Camo PNG',
    texScale: 'Tile Scale',
    secGear: 'Helmet · Webbing · Skin · Weapon',
    helmetBoost: 'Helmet Brightness',
    solidHelmet: 'Solid Helmet Color',
    webbing: 'Webbing',
    skin: 'Skin',
    boots: 'Boots',
    patch: 'Patch',
    weaponStyle: 'Weapon Finish Preset',
    wMetal: 'Metal',
    wFurn: 'Stock/Guard',
    exportCur: 'Export Current PNG',
    exportZip: '📦 Export Full ZIP',
    copyJson: 'Copy Recipe JSON',
    liveAnim: 'Live Battlefield Animation Preview',
    row0: 'Row 0 Death',
    row1: 'Row 1 Surrender',
    row2: 'Row 2 Crawl',
    row3: 'Row 3 Kneel/Aim',
    row4: 'Row 4 Walk/Fire',
    fullSheet: 'Full 30-Frame Sprite Sheet',
    wExtTitle: 'Portable Weapon Diff Extractor',
    wExtHint: 'Upload any WEAPON_X.png and WEAPON_NONE.png to isolate a portable weapon diff + auto-tagged mask_id.',
    runExtract: 'Extract Weapon Layer',
    profTitle: '16-Slot Side Profile Packer (1024×110)',
    profHint: 'Drop high-res transparent single frames to auto-trim, defringe, unify height, lock footY=107, and auto-fill unused slots.',
    exportProf: 'Export uniform_profile.png',
    autoFill: 'Auto-fill missing slots (zero WW2 leftovers)',
    defringe: 'Auto-defringe white halo edges',
    profPreview: '16-Slot Output Preview (1024×110)',
    auditTitle: 'Mod Infantry Sprite Auditor',
    auditHint: 'Select PNGs to check dimensions, transparency, white halos, clipping, missing frames, typos, and duplicates.',
    selectAuditFiles: '📂 Select PNGs to Audit',
  },
};

const state = {
  lang: 'zh',
  mode: 'masked',
  activeWeapon: 'RIFLE',
  playing: true,
  frameCol: 0,
  // Mode B buffers
  baseGray: null,
  maskId: null,
  weaponLayers: {}, // wt => { grayImg, maskImg }
  // Mode A buffers
  flatSheets: {},   // wt => RGBA img
  // Custom camo texture
  camoTexture: null,
  // Rendered output cache
  rendered: null,
  // Extractor tab
  extWeapImg: null,
  extNoneImg: null,
  extResult: null,
  // Profile packer tab
  profileSlots: {},
  packedProfile: null,
};

const $ = (id) => document.getElementById(id);
let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function applyLang() {
  const dict = I18N[state.lang];
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (dict[k]) el.textContent = dict[k];
  });
  populateSelects();
  renderProfileSlotsUI();
}

function populateSelects() {
  const cp = $('camoPreset');
  const prevC = cp.value || 'arid_digital';
  cp.innerHTML = '';
  for (const [k, v] of Object.entries(CAMO_PRESETS)) {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = state.lang === 'zh' ? v.nameZh : v.nameEn;
    cp.appendChild(opt);
  }
  cp.value = prevC;

  const ws = $('weaponStyle');
  const prevW = ws.value || 'g3_olive';
  ws.innerHTML = '';
  for (const [k, v] of Object.entries(WEAPON_STYLES)) {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = state.lang === 'zh' ? v.nameZh : v.nameEn;
    ws.appendChild(opt);
  }
  ws.value = prevW;
}

function loadCamoPreset(key) {
  const p = CAMO_PRESETS[key];
  if (!p) return;
  $('camoPattern').value = p.pattern;
  $('camoScale').value = p.scale;
  $('lblScale').textContent = p.scale.toFixed(1);
  p.colors.forEach((c, i) => { if ($(`c${i}`)) $(`c${i}`).value = c; });
  $('helmetBoost').value = p.helmetBoost;
  $('lblHelmet').textContent = p.helmetBoost.toFixed(2);
  $('colWebbing').value = p.webbing;
  $('colBoots').value = p.boots;
  $('colSkin').value = p.skin;
  renderStudio();
}

function loadWeaponStyle(key) {
  const s = WEAPON_STYLES[key];
  if (!s) return;
  $('colWMetal').value = s.metal;
  $('colWFurn').value = s.furniture;
  renderStudio();
}

function getCurrentConfig() {
  return {
    camo: {
      mode: $('camoMode').value,
      pattern: $('camoPattern').value,
      scale: parseFloat($('camoScale').value),
      colors: [$('c0').value, $('c1').value, $('c2').value, $('c3').value, $('c4').value],
      helmetBoost: parseFloat($('helmetBoost').value),
      helmetColor: $('useSolidHelmet').checked ? $('helmetColor').value : null,
      texture: state.camoTexture,
      textureScale: parseFloat($('texScale').value),
    },
    webbing: $('colWebbing').value,
    skin: $('colSkin').value,
    boots: $('colBoots').value,
    patch: $('colPatch').value,
    weaponStyle: $('weaponStyle').value,
    weaponMetal: $('colWMetal').value,
    weaponFurniture: $('colWFurn').value,
  };
}

function renderWeaponSheet(wt) {
  const cfg = getCurrentConfig();
  if (state.mode === 'masked') {
    if (!state.baseGray || !state.maskId) return null;
    const layer = wt === 'NONE' ? null : state.weaponLayers[wt] || null;
    return redressMasked({ baseGray: state.baseGray, maskId: state.maskId, weaponLayer: layer, ...cfg });
  } else {
    const noneImg = state.flatSheets.NONE;
    const targetImg = state.flatSheets[wt] || noneImg;
    if (!targetImg) return null;
    return redressFlat({
      targetImg,
      noneImg,
      isUnarmed: wt === 'NONE',
      flatOptions: { splitFurnitureByLum: wt === 'RIFLE' },
      ...cfg,
    });
  }
}

function renderStudio() {
  const wt = $('activeWeapon').value;
  state.activeWeapon = wt;
  const img = renderWeaponSheet(wt);
  state.rendered = img;
  if (!img) return;

  const bg = $('bgSelect').value;
  const sheetZoom = img.width <= 384 ? 2 : 1;
  blitRgbaToCanvas(img, $('sheetCanvas'), bg, 0, 0, img.width, img.height, sheetZoom);
  const scaleTag = `${img.width / 384}×`;
  $('sheetInfo').textContent = `${img.width}×${img.height} (${scaleTag}) · RGBA · ${state.mode === 'masked' ? 'Mode B Lossless' : 'Mode A Flat'}`;
  drawAnimFrames();
}

function drawAnimFrames() {
  if (!state.rendered) return;
  const img = state.rendered;
  const cellW = Math.floor(img.width / 6);
  const cellH = Math.floor(img.height / 5);
  const bg = $('bgSelect').value;
  const targetZoom = Math.max(1, Math.round((parseInt($('zoomSelect').value, 10) * 64) / cellW));
  for (let r = 0; r < 5; r++) {
    blitRgbaToCanvas(img, $(`anim${r}`), bg, state.frameCol * cellW, r * cellH, cellW, cellH, targetZoom);
  }
}

function loadDemo(scale) {
  const demo = generateCC0DemoTemplate(scale);
  state.baseGray = demo.baseGray;
  state.maskId = demo.maskId;
  state.weaponLayers = demo.weaponLayers;
  state.flatSheets = demo.flatSheets;
  renderStudio();
  showToast(state.lang === 'zh' ? `已加载 CC0 原创演示底模 (${scale}×, ${demo.baseGray.width}×${demo.baseGray.height})` : `Loaded CC0 Demo (${scale}×)`);
}

// ---------- Profile Packer UI ----------
function renderProfileSlotsUI() {
  const grid = $('profileSlotGrid');
  grid.innerHTML = '';
  for (const s of PROFILE_SLOTS) {
    const card = document.createElement('div');
    card.className = 'slot-card' + (state.profileSlots[s.idx] ? ' loaded' : '');
    const title = document.createElement('div');
    title.className = 'slot-title';
    title.textContent = state.lang === 'zh' ? s.zh : s.en;

    const actions = document.createElement('div');
    actions.className = 'slot-actions';

    const lbl = document.createElement('label');
    lbl.className = 'btn btn-sm btn-ghost';
    lbl.textContent = state.profileSlots[s.idx] ? '✓ 替换' : '+ 上传';
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png';
    inp.hidden = true;
    inp.addEventListener('change', async (e) => {
      if (!e.target.files[0]) return;
      state.profileSlots[s.idx] = await fileToRgba(e.target.files[0]);
      renderProfileSlotsUI();
      renderPackedProfile();
    });
    lbl.appendChild(inp);
    actions.appendChild(lbl);

    if (state.profileSlots[s.idx]) {
      const clr = document.createElement('button');
      clr.className = 'btn btn-sm btn-ghost';
      clr.textContent = '✕';
      clr.addEventListener('click', () => {
        delete state.profileSlots[s.idx];
        renderProfileSlotsUI();
        renderPackedProfile();
      });
      actions.appendChild(clr);
    }

    card.appendChild(title);
    card.appendChild(actions);
    grid.appendChild(card);
  }
}

function renderPackedProfile() {
  const packed = packProfileStrip(state.profileSlots, {
    targetHeight: parseInt($('profHeight').value, 10),
    footY: parseInt($('profFootY').value, 10),
    autoFill: $('profAutoFill').checked,
    defringe: $('profDefringe').checked,
  });
  state.packedProfile = packed;
  blitRgbaToCanvas(packed, $('profileCanvas'), 'checker', 0, 0, packed.width, packed.height, 1);
}

// ---------- Wire Events ----------
function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`panel-${btn.dataset.tab}`).classList.add('active');
    });
  });

  $('btnLang').addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    applyLang();
  });

  $('btnLoadDemo1x').addEventListener('click', () => loadDemo(1));
  $('btnLoadDemo2x').addEventListener('click', () => loadDemo(2));

  // Mode A / Mode B switcher
  $('modeSwitch').querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('modeSwitch').querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.mode = btn.dataset.mode;
      $('modeBInputs').classList.toggle('hidden', state.mode !== 'masked');
      $('modeAInputs').classList.toggle('hidden', state.mode !== 'flat');
      renderStudio();
    });
  });

  // File uploads (Mode B & A)
  $('inBaseGray').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.baseGray = await fileToRgba(e.target.files[0]);
    showToast(`base_gray loaded (${state.baseGray.width}×${state.baseGray.height})`);
    renderStudio();
  });
  $('inMaskId').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.maskId = await fileToRgba(e.target.files[0]);
    showToast(`mask_id loaded (${state.maskId.width}×${state.maskId.height})`);
    renderStudio();
  });
  $('inWeapGray').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const wt = $('activeWeapon').value;
    state.weaponLayers[wt] = state.weaponLayers[wt] || {};
    state.weaponLayers[wt].grayImg = await fileToRgba(e.target.files[0]);
    showToast(`WEAPON_${wt} gray loaded`);
    renderStudio();
  });
  $('inWeapMask').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const wt = $('activeWeapon').value;
    state.weaponLayers[wt] = state.weaponLayers[wt] || {};
    state.weaponLayers[wt].maskImg = await fileToRgba(e.target.files[0]);
    showToast(`WEAPON_${wt} mask loaded`);
    renderStudio();
  });
  $('inFlatNone').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.flatSheets.NONE = await fileToRgba(e.target.files[0]);
    showToast(`Flat NONE loaded (${state.flatSheets.NONE.width}×${state.flatSheets.NONE.height})`);
    renderStudio();
  });
  $('inFlatWeap').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const wt = $('activeWeapon').value;
    state.flatSheets[wt] = await fileToRgba(e.target.files[0]);
    showToast(`Flat WEAPON_${wt} loaded`);
    renderStudio();
  });

  // Auto-sample palette from profile
  $('inProfileSample').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const img = await fileToRgba(e.target.files[0]);
    const ext = extractPaletteFromProfile(img);
    ext.colors.forEach((c, i) => { if ($(`c${i}`)) $(`c${i}`).value = c; });
    $('helmetBoost').value = ext.helmetBoost;
    $('lblHelmet').textContent = ext.helmetBoost.toFixed(2);
    $('colSkin').value = ext.skin;
    $('camoMode').value = 'procedural';
    $('camoProcBox').classList.remove('hidden');
    $('camoTexBox').classList.add('hidden');
    renderStudio();
    showToast(`已从侧视图自动提取 5 色迷彩与肤色 (${ext.skin})`);
  });

  // Custom seamless camo texture
  $('inCamoTex').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.camoTexture = await fileToRgba(e.target.files[0]);
    $('camoMode').value = 'texture';
    renderStudio();
    showToast(`迷彩贴图已加载 (${state.camoTexture.width}×${state.camoTexture.height})`);
  });

  $('camoMode').addEventListener('change', () => {
    const isTex = $('camoMode').value === 'texture';
    $('camoProcBox').classList.toggle('hidden', isTex);
    $('camoTexBox').classList.toggle('hidden', !isTex);
    renderStudio();
  });

  $('camoPreset').addEventListener('change', (e) => loadCamoPreset(e.target.value));
  $('weaponStyle').addEventListener('change', (e) => loadWeaponStyle(e.target.value));

  ['activeWeapon', 'camoPattern', 'useSolidHelmet', 'helmetColor', 'colWebbing', 'colSkin', 'colBoots', 'colPatch', 'colWMetal', 'colWFurn', 'c0', 'c1', 'c2', 'c3', 'c4', 'bgSelect', 'zoomSelect'].forEach((id) => {
    $(id).addEventListener('input', renderStudio);
    $(id).addEventListener('change', renderStudio);
  });
  $('camoScale').addEventListener('input', () => { $('lblScale').textContent = parseFloat($('camoScale').value).toFixed(1); renderStudio(); });
  $('texScale').addEventListener('input', () => { $('lblTexScale').textContent = parseFloat($('texScale').value).toFixed(2); renderStudio(); });
  $('helmetBoost').addEventListener('input', () => { $('lblHelmet').textContent = parseFloat($('helmetBoost').value).toFixed(2); renderStudio(); });

  $('btnPlayPause').addEventListener('click', () => {
    state.playing = !state.playing;
    $('btnPlayPause').textContent = state.playing ? '⏸' : '▶';
  });

  // Exports
  $('btnExportCurrent').addEventListener('click', async () => {
    if (!state.rendered) return showToast('请先加载底模');
    const code = ($('unitCode').value || 'custom').trim();
    const wt = $('activeWeapon').value;
    const png = await rgbaToPngBytes(state.rendered);
    downloadBytes(png, `uniform_game_${code}_WEAPON_${wt}.png`, 'image/png');
    showToast(`已导出 uniform_game_${code}_WEAPON_${wt}.png`);
  });

  $('btnExportZip').addEventListener('click', async () => {
    const code = ($('unitCode').value || 'custom').trim();
    const files = [];
    const available =
      state.mode === 'masked'
        ? ['NONE', ...Object.keys(state.weaponLayers)]
        : Object.keys(state.flatSheets);
    for (const wt of [...new Set(available)]) {
      const img = renderWeaponSheet(wt);
      if (!img) continue;
      files.push({ name: `uniform_${code}/uniform_game_${code}_WEAPON_${wt}.png`, data: await rgbaToPngBytes(img) });
    }
    if (state.packedProfile) {
      files.push({ name: `uniform_${code}/uniform_profile_${code}.png`, data: await rgbaToPngBytes(state.packedProfile) });
    }
    if (!files.length) return showToast('没有可导出的贴图，请先加载底模');
    const zip = buildZip(files);
    downloadBytes(zip, `uniform_${code}.zip`, 'application/zip');
    showToast(`已打包导出 uniform_${code}.zip (${files.length} 张透明 PNG)`);
  });

  $('btnCopyJson').addEventListener('click', async () => {
    const cfg = getCurrentConfig();
    const recipe = {
      code: ($('unitCode').value || 'custom').trim(),
      mode: state.mode,
      camo: {
        pattern: cfg.camo.pattern,
        scale: cfg.camo.scale,
        colors: cfg.camo.colors,
        helmetBoost: cfg.camo.helmetBoost,
        helmetColor: cfg.camo.helmetColor,
      },
      webbing: cfg.webbing,
      skin: cfg.skin,
      boots: cfg.boots,
      patch: cfg.patch,
      weapons: [
        { name: 'NONE' },
        { name: $('activeWeapon').value, style: cfg.weaponStyle, metal: cfg.weaponMetal, furniture: cfg.weaponFurniture },
      ],
    };
    const txt = JSON.stringify(recipe, null, 2);
    try {
      await navigator.clipboard.writeText(txt);
      showToast('已复制 JSON 配方到剪贴板！');
    } catch {
      downloadBytes(new TextEncoder().encode(txt), `${recipe.code}.recipe.json`, 'application/json');
      showToast('已下载 JSON 配方文件！');
    }
  });

  // Tab 2: Weapon Extractor
  $('inExtWeap').addEventListener('change', async (e) => {
    if (e.target.files[0]) { state.extWeapImg = await fileToRgba(e.target.files[0]); showToast('已加载 WEAPON_X.png'); }
  });
  $('inExtNone').addEventListener('change', async (e) => {
    if (e.target.files[0]) { state.extNoneImg = await fileToRgba(e.target.files[0]); showToast('已加载 WEAPON_NONE.png'); }
  });
  $('diffThresh').addEventListener('input', () => { $('lblDiffTh').textContent = $('diffThresh').value; });
  $('btnRunExtract').addEventListener('click', () => {
    if (!state.extWeapImg || !state.extNoneImg) return showToast('请先同时上传 WEAPON_X 与 WEAPON_NONE');
    try {
      const res = extractWeaponDiff(state.extWeapImg, state.extNoneImg, parseInt($('diffThresh').value, 10));
      state.extResult = res;
      blitRgbaToCanvas(res.diffImg, $('extCanvas'), 'checker', 0, 0, res.diffImg.width, res.diffImg.height, 2);
      $('extStats').textContent = `提取成功：共分离出 ${res.extractedPx} 个武器/持握像素（已同步生成自动标注 mask_id）`;
      $('btnDlWeapDiff').disabled = false;
      $('btnDlWeapMask').disabled = false;
    } catch (err) {
      showToast(err.message);
    }
  });
  $('btnDlWeapDiff').addEventListener('click', async () => {
    if (!state.extResult) return;
    downloadBytes(await rgbaToPngBytes(state.extResult.diffImg), 'WEAPON_extracted_diff.png', 'image/png');
  });
  $('btnDlWeapMask').addEventListener('click', async () => {
    if (!state.extResult) return;
    downloadBytes(await rgbaToPngBytes(state.extResult.maskImg), 'WEAPON_extracted_mask.png', 'image/png');
  });

  // Tab 3: Profile Packer
  ['profHeight', 'profFootY', 'profAutoFill', 'profDefringe'].forEach((id) => {
    $(id).addEventListener('input', () => {
      $('lblProfH').textContent = $('profHeight').value;
      $('lblProfFoot').textContent = $('profFootY').value;
      renderPackedProfile();
    });
    $(id).addEventListener('change', renderPackedProfile);
  });
  $('btnExportProfile').addEventListener('click', async () => {
    if (!state.packedProfile) return showToast('请先上传至少一张单帧图');
    const code = ($('unitCode').value || 'custom').trim();
    downloadBytes(await rgbaToPngBytes(state.packedProfile), `uniform_profile_${code}.png`, 'image/png');
    showToast(`已导出 uniform_profile_${code}.png`);
  });

  // Tab 4: Auditor
  $('inAuditFiles').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const entries = [];
    for (const f of files) {
      entries.push({ name: f.webkitRelativePath || f.name, img: await fileToRgba(f) });
    }
    const res = auditBatch(entries);
    $('auditSummary').innerHTML = `
      <div class="stat-pill">总计 / Total: <b>${res.total}</b></div>
      <div class="stat-pill ${res.errors ? 'err' : 'ok'}">严重错误 / Errors: <b>${res.errors}</b></div>
      <div class="stat-pill ${res.warnings ? 'warn' : 'ok'}">警告 / Warnings: <b>${res.warnings}</b></div>
      <div class="stat-pill">重复组 / Duplicates: <b>${res.duplicateGroups.length}</b></div>
    `;
    const rowsHtml = res.reports
      .map((r) => {
        const iss = r.issues.length
          ? r.issues.map((i) => `<span style="color:${i.level === 'error' ? '#ff8b8b' : '#ffd479'}">[${i.level}] ${i.msg}</span>`).join('<br/>')
          : '<span style="color:#6ee7a0">✓ OK</span>';
        return `<tr><td>${r.name}</td><td>${r.width}×${r.height}</td><td>${r.kind}</td><td>${r.populatedCells}/${r.totalCells}</td><td>${r.whiteFringePx}</td><td>${iss}</td></tr>`;
      })
      .join('');
    $('auditTableWrap').innerHTML = `<table class="audit-table"><thead><tr><th>文件</th><th>尺寸</th><th>类型</th><th>有效格</th><th>白边px</th><th>诊断</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  });
}

// Init
populateSelects();
bindEvents();
applyLang();
loadDemo(1);
renderPackedProfile();
setInterval(() => {
  if (state.playing && state.rendered) {
    state.frameCol = (state.frameCol + 1) % 6;
    drawAnimFrames();
  }
}, 240);
