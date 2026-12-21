import { originalDemo, demoFiles } from '../core/original-demo.js';
// FF-Uniform-Studio Interactive Web Application (Zero-dependency ES Module)
import { bindEditor } from './editor.js';
import { bindLibrary } from './library.js';
import { bindDraft } from './draft.js';
import { inspectGroup, selectLayers } from '../core/library.js';
import { outputPlan, review } from './review.js';
import { readUnits } from '../core/recipe.js';
import { CAMO_PRESETS, extractPaletteFromProfile } from '../core/camo.js';
import { redressFlat, redressMasked, redressProfileFlat, redressProfileMasked, WEAPON_STYLES } from '../core/redress.js';
import { extractWeaponDiff } from '../core/weapon-diff.js';
import { PROFILE_SLOTS, packProfileStrip, splitProfileStrip, fitFrameToSlot } from '../core/profile-packer.js';
import { bindAudit } from './audit.js';
import { importTemplate, checkGameSheet, checkProfile } from '../core/project.js';
import { buildZip } from '../core/zip.js';
import { generateCC0DemoTemplate } from '../core/demo-template.js';
import { generateSquadXml } from '../core/squad-xml.js';
import { fileToRgba, rgbaToPngBytes, downloadBytes, blitRgbaToCanvas } from './canvas-io.js';

const DEFAULT_WEAPON_STYLES = {
  RIFLE: { style: 'g3_olive',    metal: WEAPON_STYLES.g3_olive.metal,    furniture: WEAPON_STYLES.g3_olive.furniture },
  LMG:   { style: 'metal_black', metal: WEAPON_STYLES.metal_black.metal, furniture: WEAPON_STYLES.metal_black.furniture },
  SMG:   { style: 'ak_wood',     metal: WEAPON_STYLES.ak_wood.metal,     furniture: WEAPON_STYLES.ak_wood.furniture },
  RPG:   { style: 'rpg_olive',   metal: WEAPON_STYLES.rpg_olive.metal,   furniture: WEAPON_STYLES.rpg_olive.furniture },
};

const I18N = {
  zh: {
    newProject: '新建空白项目',
    loadBase: '可选 · 先选基础 Uniforms 目录',
    clearBase: '清除基础目录',
    layoutMod: '合并到已有 Mod 目录',
    layoutAssets: '仅素材目录',
    modHint: '解压到已有 Mod 根目录。新增兵种须另行核对 mod.txt、装备表和武器 ID。',
    assetsHint: '仅含 uniform_ 目录，放入 Images/Uniforms/。',
    rights: '独立社区工具 · 图片在本机处理。代码采用 MIT 许可，标明 CC0 的示例可自由使用。导入素材的权利归原权利人，发布前请核对授权。',
    subtitle: '交战 (Firefight) 步兵一键换装与贴图生成工具',
    loadDemo1x: '🔄 CC0 示例', loadOriginal: '载入原版步兵示例',
    loadDemo2x: '✨ 试玩 2× 高清示例',
    tabStudio: '1. 一键换装出包',
    tabProfile: '2. 拼 16 格侧视图',
    tabWeapon: '3. 抠旧图武器',
    tabAudit: '4. 贴图查错',
    step1Title: '第一步：起名字 & 选底模',
    step2Title: '第二步：选迷彩与衣服配色',
    step3Title: '第三步：一键导出成品',
    unitCode: '兵种英文代号',
    activeWeapon: '当前查看武器',
    smartImportBtn: '📂 导入一个兵种的 PNG（替换当前素材）',
    tplDefaultNote: '当前使用内置 CC0 示例。批量导入将替换当前素材。',
    advTemplateSum: '⚙️ 高级底模选项（单独传文件 / 3D 无损灰模 / 阴影柔化）',
    modeB: '3D 无损灰模',
    modeA: '普通扁平旧图',
    weaponGray: '当前武器 gray',
    weaponMask: '当前武器 mask',
    flatWeaponFile: '当前武器表 .png',
    flatHelmetMask: '可选头盔遮罩',
    flatProfileFile: 'uniform_profile.png',
    flatContrast: '深色旧图阴影柔化',
    confirmAddWeap: '添加',
    uploadCamoShort: '🖼 传迷彩图',
    pickFromProfile: '🎨 从立绘吸色',
    camoPreset: '一键套用迷彩 / 军服色',
    usingCustomTex: '✅ 已启用自定义迷彩图',
    backToPreset: '✕ 换回预设',
    camoPattern: '迷彩斑块形状',
    camoScale: '斑块大小',
    texScale: '缩放',
    advColorSum: '⚙️ 微调迷彩斑块大小、头盔亮度与枪械细节色',
    helmetBoost: '头盔明暗',
    solidHelmet: '头盔单改纯色',
    headgearPreset: '头盔 / 帽型',
    hgNone: '原版钢盔',
    hgBoonie: '奔尼帽 (示例)',
    hgBeret: '贝雷帽 (随臂章色)',
    hgConical: '斗笠 (随背心色)',
    hgCustom: '上传自定义帽饰...',
    solidPants: '裤子单改纯色',
    webbing: '背心/腰带',
    skin: '肤色',
    boots: '靴子',
    patch: '臂章/贝雷帽',
    weaponStyle: '枪械配色',
    wMetal: '枪管金属色',
    wFurn: '枪托护木色',
    exportCur: '仅下载当前单张 PNG',
    exportZip: '📦 导出 ZIP',
    library: '本地底模库 · 原版 / 社区制服',
    chooseFolder: '选择制服目录',
    chooseApk: '📦 读取本地 APK / ZIP',
    libraryHint: '可直接读取本地游戏/Mod 的 .apk 或 .zip，或选取 Images/Uniforms 目录 / 多选 PNG。按页按需读取，选中后替换当前底模，原文件不变。',
    copyJson: '复制配方 JSON',
    advExportSum: '⚙️ 打包选项',
    syncProfileOpt: '包含 16 格侧视图',
    emitXmlOpt: '附加编制 TXT 草稿（需登记装备表）',
    addQueue: '➕ 暂存到多兵种合集',
    exportQueue: '📦 导出多兵种合集 ZIP',
    clearQueue: '清空',
    syncedProfTitle: '同步生成的 16 格侧视立绘条 (uniform_profile)',
    liveAnim: '实时战场效果预览',
    row0: '阵亡倒地',
    row1: '负伤/投降',
    row2: '匍匐前进',
    row3: '卧姿→站立瞄准',
    row4: '站立行进',
    fullSheet: '完整 30 帧俯视贴图表',
    wExtTitle: '从旧兵种图里“借”武器',
    wExtHint: '仅使用有权处理的贴图。差分可能保留手部和衣袖，公开分享前请核对授权。',
    extWeapLbl: '1. 上传旧兵种持枪图 (如 WEAPON_RIFLE.png)',
    extNoneLbl: '2. 上传同一兵种空手图 (WEAPON_NONE.png)',
    advExtSum: '⚙️ 调整抠枪灵敏度（默认 38 即可）',
    runExtract: '✂️ 开始抠取武器',
    sendToStudio: '→ 直接送到第 1 页给新兵用',
    profTitle: '拼 16 格侧视立绘条 (uniform_profile)',
    profHint: '把单张士兵图（AI 生图带白底/纯色底也能自动抠干净）放进格子即可。通常只传「0 空手」和「2 步枪」两张，就能自动填满整条！',
    advProfSum: '⚙️ 微调人物身高、抠底力度与高清倍率（默认已调好，一般不用动）',
    importStrip: '✂️ 拆解现有 16 格旧图',
    applyStudioCamo: '🎨 套用第 1 页迷彩换色',
    clearSlots: '清空',
    exportProf: '📦 导出侧视图 PNG',
    autoFill: '自动补齐空缺格子',
    defringe: '自动消除边缘白边',
    removeBg: '自动抠除纯色背景',
    bgTol: '抠纯色底力度',
    postureScale: '跪姿(12)/坐姿(15)自动缩矮',
    keepWeapOpt: '套用迷彩时保留原图手里的枪械颜色',
    profScale: '输出清晰度',
    profPreview: '成品 16 格实时预览',
    auditTitle: 'Mod 步兵贴图一键查错',
    auditHint: '选择贴图或整个 Mod 目录。可先指定基础游戏的 Uniforms 目录，仅按路径核对基础资源。',
    selectAuditFiles: '📂 选择图片 / TXT 查错',
    selectAuditDir: '📁 选择整个文件夹查错',
  },
  en: {
    newProject: 'New blank project',
    loadBase: 'Optional · Select base Uniforms first',
    clearBase: 'Clear base',
    layoutMod: 'Merge into an existing Mod',
    layoutAssets: 'Sprite folders only',
    modHint: 'Extract into an existing Mod. Verify mod.txt, equipment and weapon IDs for new squads.',
    assetsHint: 'Copy uniform_ folders into Images/Uniforms/.',
    rights: 'Independent community tool · Local image processing. MIT code and CC0 demo art. Check rights before sharing imported artwork.',
    subtitle: 'Easy One-Click Infantry Uniform Maker for Firefight',
    loadDemo1x: '🔄 CC0 demo', loadOriginal: 'Load original infantry demo',
    loadDemo2x: '✨ Try 2× HD Demo',
    tabStudio: '1. Uniform Maker',
    tabProfile: '2. Side Portraits',
    tabWeapon: '3. Borrow Weapon',
    tabAudit: '4. Check Errors',
    step1Title: 'Step 1: Name & Base Sprite',
    step2Title: 'Step 2: Camo & Colors',
    step3Title: 'Step 3: One-Click Export',
    unitCode: 'Unit Code Name',
    activeWeapon: 'Preview Weapon',
    smartImportBtn: '📂 Import one uniform (replace layers)',
    tplDefaultNote: 'CC0 demo loaded. Import replaces current layers.',
    advTemplateSum: '⚙️ Advanced Base Options (Manual files / 3D Mask / Shadow Softening)',
    modeB: '3D Lossless Mask',
    modeA: 'Flat Sprite Sheet',
    weaponGray: 'Weapon gray.png',
    weaponMask: 'Weapon mask.png',
    flatWeaponFile: 'Weapon Sheet .png',
    flatHelmetMask: 'Optional helmet_mask',
    flatProfileFile: 'uniform_profile.png',
    flatContrast: 'Dark Sprite Shadow Softening',
    confirmAddWeap: 'Add',
    uploadCamoShort: '🖼 Camo PNG',
    pickFromProfile: '🎨 Pick Colors',
    camoPreset: 'Camo / Uniform Style',
    usingCustomTex: '✅ Custom Camo PNG Active',
    backToPreset: '✕ Use Preset',
    camoPattern: 'Blotch Shape',
    camoScale: 'Blotch Size',
    texScale: 'Scale',
    advColorSum: '⚙️ Fine-tune Camo Size, Helmet Brightness & Gun Colors',
    helmetBoost: 'Helmet Shade',
    solidHelmet: 'Solid Helmet Color',
    headgearPreset: 'Helmet / Hat',
    hgNone: 'Standard Helmet',
    hgBoonie: 'Boonie Hat (Demo)',
    hgBeret: 'Beret (Uses Patch Color)',
    hgConical: 'Conical Hat (Uses Vest Color)',
    hgCustom: 'Custom Hat PNG...',
    solidPants: 'Solid Pants Color',
    webbing: 'Vest / Belt',
    skin: 'Skin',
    boots: 'Boots',
    patch: 'Patch / Beret',
    weaponStyle: 'Gun Finish',
    wMetal: 'Gun Metal',
    wFurn: 'Gun Stock',
    exportCur: 'Download Single PNG',
    exportZip: '📦 Export ZIP',
    library: 'Local templates · Game / Community', chooseFolder: 'Choose Uniforms folder', chooseApk: '📦 Open local APK / ZIP',
    libraryHint: 'Open a local game/Mod .apk or .zip directly, or pick a Uniforms folder / PNGs. Loaded lazily per page; source files remain unchanged.',
    unload: 'Cancel and clear list', saveDraft: 'Save draft', restoreDraft: 'Restore', deleteDraft: 'Delete draft',
    autoDraft: 'Autosave locally with images, excluding the queue', saveRecipe: 'Save recipe', readRecipe: 'Open recipe',
    review: 'Output files and extras', editor: 'Zone brush · Select a cell on the sheet',
    paintHint: 'Edits are per sheet. Release to render. Pinch to zoom and pan. Loading edits replaces corrections for this sheet.',
    copyJson: 'Copy recipe JSON',
    advExportSum: '⚙️ Package options',
    syncProfileOpt: 'Include 16-Slot Side Profile',
    emitXmlOpt: 'Add draft TXT (register in equipment list)',
    addQueue: '➕ Add to Multi-Unit Pack',
    exportQueue: '📦 Export Multi-Unit ZIP',
    clearQueue: 'Clear',
    syncedProfTitle: 'Synced 16-Slot Side Portrait Strip (uniform_profile)',
    liveAnim: 'Live Battlefield Preview',
    row0: 'Fallen',
    row1: 'Wounded / Surrender',
    row2: 'Crawling',
    row3: 'Prone → Aim',
    row4: 'Walking',
    fullSheet: 'Full 30-Frame Top-Down Sheet',
    wExtTitle: 'Borrow Weapon from Existing Sprite',
    wExtHint: 'Use authorized images. A difference layer can retain hands and sleeves. Check redistribution rights.',
    extWeapLbl: '1. Armed Sheet (WEAPON_X.png)',
    extNoneLbl: '2. Unarmed Sheet (WEAPON_NONE.png)',
    advExtSum: '⚙️ Sensitivity (Default 38 works best)',
    runExtract: '✂️ Extract Weapon',
    sendToStudio: '→ Send Weapon to Step 1',
    profTitle: '16-Slot Side Portrait Builder (uniform_profile)',
    profHint: 'Drop single soldier images (AI solid-color backgrounds are removed automatically). Usually uploading Slot 0 and Slot 2 fills the whole strip!',
    advProfSum: '⚙️ Fine-tune Height, BG Removal & HD Scale (Pre-configured)',
    importStrip: '✂️ Split Existing 16-Slot Strip',
    applyStudioCamo: '🎨 Apply Step 1 Camo',
    clearSlots: 'Clear',
    exportProf: '📦 Export Profile PNG',
    autoFill: 'Auto-fill empty slots',
    defringe: 'Remove white fringes',
    removeBg: 'Auto-remove solid background',
    bgTol: 'BG Removal Strength',
    postureScale: 'Auto-scale kneel(12)/sit(15)',
    keepWeapOpt: 'Keep original gun colors when applying camo',
    profScale: 'Resolution',
    profPreview: 'Live 16-Slot Preview',
    auditTitle: 'One-Click Mod Sprite Checker',
    auditHint: 'Select sprites or a Mod folder. Optionally select the base Uniforms directory first for path checks.',
    selectAuditFiles: '📂 Check PNG / TXT Files',
    selectAuditDir: '📁 Check Whole Folder',
  },
};

let editor, draft, revision = 0;
const state = {
  extras: [], edits: {}, sourceCode: '', zoneMap: null, seed: 101, weights: null, colorCount: 5,
  lang: 'zh',
  mode: 'masked',
  activeWeapon: 'RIFLE',
  playing: true,
  frameCol: 0,
  // Mode B buffers
  baseGray: null,
  maskId: null,
  profileBaseGray: null,
  profileMaskId: null,
  weaponLayers: {}, // wt => { grayImg, maskImg }
  headgearLayers: {}, // key => { grayImg, maskImg }
  customHeadgear: { grayImg: null, maskImg: null },
  // Mode A buffers
  flatSheets: {},   // wt => RGBA img
  flatHelmetMask: null,
  flatProfile: null,
  // Per-weapon independent finish styles (fixes ZIP batch export!)
  weaponStyles: structuredClone(DEFAULT_WEAPON_STYLES),
  // Custom camo texture
  camoTexture: null,
  // Rendered output cache
  rendered: null,
  syncedProfile: null,
  // Batch faction queue
  batchQueue: [], // Array<{ code, files: Array<{name, data}>, pngCount }>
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
  updateLayout();
  if (isDemo) $('tplStatus').textContent = dict.tplDefaultNote;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (dict[k]) el.textContent = dict[k];
  });
  populateSelects();
  renderProfileSlotsUI();
}

function populateSelects() {
  const cp = $('camoPreset');
  const prevC = cp.options.length ? cp.value : 'arid_digital';
  cp.innerHTML = '';
  const custom = document.createElement('option');
  custom.textContent = state.lang === 'zh' ? '自定义配方' : 'Custom recipe';
  custom.value = '';
  custom.disabled = true;
  cp.append(custom);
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
  state.seed = p.seed ?? 101;
  state.weights = p.weights || null;
  state.colorCount = p.colors.length;
  for (const key of ['Helmet','Pants']) {
    const id = key.toLowerCase()+'Color';
    $('useSolid'+key).checked = Boolean(p[id]);
    if (p[id]) $(id).value = p[id];
  }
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

function getWeaponStyleFor(wt) {
  if (!state.weaponStyles[wt]) {
    state.weaponStyles[wt] = {
      style: 'metal_black',
      metal: WEAPON_STYLES.metal_black.metal,
      furniture: WEAPON_STYLES.metal_black.furniture,
    };
  }
  return state.weaponStyles[wt];
}

function syncWeaponStyleUI(wt) {
  const ws = getWeaponStyleFor(wt);
  $('lblWeapTarget').textContent = wt;
  $('weaponStyle').value = ws.style;
  $('colWMetal').value = ws.metal;
  $('colWFurn').value = ws.furniture;
}

function loadWeaponStyle(key) {
  const s = WEAPON_STYLES[key];
  if (!s) return;
  const wt = $('activeWeapon').value;
  state.weaponStyles[wt] = { style: key, metal: s.metal, furniture: s.furniture };
  $('colWMetal').value = s.metal;
  $('colWFurn').value = s.furniture;
  renderStudio();
}

function getActiveHeadgearLayer() {
  const sel = $('headgearSelect').value;
  if (sel === 'none') return null;
  if (sel === 'custom') return state.customHeadgear.grayImg ? state.customHeadgear : null;
  return state.headgearLayers[sel] || null;
}

function getCurrentConfig(weaponKey = null) {
  const wt = weaponKey || $('activeWeapon').value;
  const ws = getWeaponStyleFor(wt);
  return {
    camo: {
      mode: $('camoMode').value,
      pattern: $('camoPattern').value,
      scale: parseFloat($('camoScale').value),
      seed: state.seed, weights: state.weights,
      colors: Array.from({length:state.colorCount},(_,i)=>$('c'+i).value),
      helmetBoost: parseFloat($('helmetBoost').value),
      helmetColor: $('useSolidHelmet').checked ? $('helmetColor').value : null,
      texture: state.camoTexture,
      textureScale: parseFloat($('texScale').value),
    },
    pantsColor: $('useSolidPants').checked ? $('pantsColor').value : null,
    headgearLayer: getActiveHeadgearLayer(),
    webbing: $('colWebbing').value,
    skin: $('colSkin').value,
    boots: $('colBoots').value,
    patch: $('colPatch').value,
    flatContrast: parseFloat($('flatContrast').value) || 0.72,
    weaponStyle: ws.style,
    weaponMetal: ws.metal,
    weaponFurniture: ws.furniture,
  };
}

function renderSyncedProfileSheet() {
  const cfg = getCurrentConfig('RIFLE');
  if (state.mode === 'masked') {
    if (state.profileBaseGray && state.profileMaskId) {
      return redressProfileMasked({ baseGray: state.profileBaseGray, maskId: state.profileMaskId, ...cfg });
    }
  } else {
    const srcProf = state.flatProfile || (Object.keys(state.profileSlots).length ? state.packedProfile : null);
    if (srcProf) {
      return redressProfileFlat({
        profileImg: srcProf,
        keepWeapons: $('profKeepWeapons') ? $('profKeepWeapons').checked : true,
        ...cfg,
      });
    }
  }
  return null;
}

function renderWeaponSheet(wt, zoneMap = null) {
  const cfg = getCurrentConfig(wt);
  cfg.edits = state.edits[state.mode+'/'+wt];
  cfg.zoneMap = zoneMap;
  if (state.mode === 'masked') {
    if (!state.baseGray || !state.maskId) return null;
    const layer = wt === 'NONE' ? null : state.weaponLayers[wt] || null;
    if (wt !== 'NONE' && !layer?.grayImg) return null;
    return redressMasked({ baseGray: state.baseGray, maskId: state.maskId, weaponLayer: layer, ...cfg });
  } else {
    const noneImg = state.flatSheets.NONE;
    const targetImg = state.flatSheets[wt];
    if (!targetImg) return null;
    return redressFlat({
      targetImg,
      noneImg,
      isUnarmed: wt === 'NONE',
      helmetMask: state.flatHelmetMask,
      flatOptions: { splitFurnitureByLum: wt === 'RIFLE' || wt.startsWith('RIFLE_') },
      ...cfg,
    });
  }
}

function refreshReview() {
  revision++;
  review(state,refreshReview);
  draft?.schedule();
}

function renderStudio() {
  try { drawStudio(); }
  catch (error) {
    state.rendered = state.syncedProfile = null;
    $('sheetInfo').textContent = error.message;
    showToast(error.message);
  }
  editor?.refresh();
  refreshReview();
}

function drawStudio() {
  const wt = $('activeWeapon').value;
  state.activeWeapon = wt;
  for (const opt of $('headgearSelect').options) {
    opt.disabled = !['none','custom'].includes(opt.value) && !state.headgearLayers[opt.value];
  }
  const src = state.mode === 'flat' ? state.flatSheets[wt] : state.baseGray;
  state.zoneMap = $('editor').open && src ? new Uint8Array(src.width*src.height) : null;
  const img = renderWeaponSheet(wt,state.zoneMap);
  state.rendered = img;
  const bg = $('bgSelect').value;
  if (!img) {
    for (const id of ['sheetCanvas','anim0','anim1','anim2','anim3','anim4']) $(id).width = 0;
    $('sheetInfo').textContent = '缺少当前图层 / Missing layer';
  } else {
    const sheetZoom = img.width <= 384 ? 2 : 1;
    blitRgbaToCanvas(img, $('sheetCanvas'), bg, 0, 0, img.width, img.height, sheetZoom);
    const scaleTag = `${img.width / 384}×`;
    $('sheetInfo').textContent = `${img.width}×${img.height} (${scaleTag}) · RGBA · ${state.mode === 'masked' ? 'Mode B Lossless' : 'Mode A Flat'}`;
    drawAnimFrames();
  }
  const sProf = renderSyncedProfileSheet();
  state.syncedProfile = sProf;
  if (sProf) {
    blitRgbaToCanvas(sProf, $('syncProfileCanvas'), bg, 0, 0, sProf.width, sProf.height, 1);
    $('syncProfileInfo').textContent = `${sProf.width}×${sProf.height} (${sProf.width / 1024}×) · 16 Slots Synced`;
  } else {
    $('syncProfileCanvas').width = 0;
    $('syncProfileInfo').textContent = state.lang === 'zh' ? '未加载侧视底模' : 'No profile template';
  }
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

let projectSeq = 0;
let isDemo = false;

function updateLayout() {
  const mod = $('layout').value === 'mod';
  $('chkEmitXml').disabled = !mod;
  if (!mod) $('chkEmitXml').checked = false;
  $('layoutHint').textContent = I18N[state.lang][mod ? 'modHint' : 'assetsHint'];
}

function resetProject() {
  projectSeq++;
  isDemo = false;
  draft?.cancel();
  $('autoDraft').checked = false;
  $('recipeStatus').textContent = '';
  $('pickRecipe').hidden = true;
  $('pickRecipe').replaceChildren();
  Object.assign(state, {
    edits: {}, extras: [], sourceCode: '', zoneMap: null,
    baseGray: null, maskId: null, profileBaseGray: null, profileMaskId: null,
    flatSheets: {}, flatHelmetMask: null, flatProfile: null, weaponLayers: {},
    headgearLayers: {}, customHeadgear: {}, camoTexture: null, profileSlots: {},
    rendered: null, syncedProfile: null, packedProfile: null,
    weaponStyles: structuredClone(DEFAULT_WEAPON_STYLES),
  });
  $('headgearSelect').value = 'none';
  $('customHeadgearBox').classList.add('hidden');
  $('camoMode').value = 'procedural';
  $('camoProcBox').classList.remove('hidden');
  $('camoTexBox').classList.add('hidden');
  $('tplStatus').textContent = '空白项目 / Blank project';
  for (const input of document.querySelectorAll('#panel-studio input[type=file]')) input.value = '';
  syncWeaponStyleUI($('activeWeapon').value);
  renderProfileSlotsUI();
  renderPackedProfile(false);
}

function loadDemo(scale) {
  resetProject();
  isDemo = true;
  $('activeWeapon').value = 'RIFLE';
  $('unitCode').value = 'custom_inf';
  const demo = generateCC0DemoTemplate(scale);
  state.mode = 'masked';
  $('modeSwitch').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'masked'));
  $('modeBInputs').classList.remove('hidden');
  $('modeAInputs').classList.add('hidden');
  state.baseGray = demo.baseGray;
  state.maskId = demo.maskId;
  state.profileBaseGray = demo.profileBaseGray;
  state.profileMaskId = demo.profileMaskId;
  state.weaponLayers = demo.weaponLayers;
  state.headgearLayers = demo.headgearLayers;
  state.flatSheets = demo.flatSheets;
  state.flatProfile = demo.profileFlat;
  $('tplStatus').className = 'status-note';
  $('tplStatus').textContent = I18N[state.lang].tplDefaultNote;
  syncWeaponStyleUI($('activeWeapon').value);
  renderStudio();
  showToast(state.lang === 'zh' ? `已加载内置示例底模 (${scale}×)` : `Loaded Demo Soldier (${scale}×)`);
}

// ---------- Profile Packer UI ----------
function renderProfileSlotsUI() {
  const grid = $('profileSlotGrid');
  grid.innerHTML = '';
  const postureScale = $('profPostureScale').checked;
  const outScale = parseInt($('profScale').value, 10) || 1;
  const profOpts = {
    targetHeight: parseInt($('profHeight').value, 10),
    footY: parseInt($('profFootY').value, 10),
    defringe: $('profDefringe').checked,
    removeBg: $('profRemoveBg').checked,
    bgTolerance: parseInt($('profBgTol').value, 10),
  };
  for (const s of PROFILE_SLOTS) {
    const hRatio = postureScale ? (s.heightRatio ?? 1.0) : 1.0;
    const card = document.createElement('div');
    card.className = 'slot-card' + (state.profileSlots[s.idx] ? ' loaded' : '');
    const title = document.createElement('div');
    title.className = 'slot-title';
    title.textContent = state.lang === 'zh' ? s.zh : s.en;

    card.appendChild(title);

    if (state.profileSlots[s.idx]) {
      const thumb = document.createElement('canvas');
      thumb.className = 'slot-thumb';
      const fitted = fitFrameToSlot(state.profileSlots[s.idx], { ...profOpts, heightRatio: hRatio });
      blitRgbaToCanvas(fitted, thumb, 'checker', 0, 0, fitted.width, fitted.height, 1);
      card.appendChild(thumb);
    }

    const actions = document.createElement('div');
    actions.className = 'slot-actions';

    const lbl = document.createElement('label');
    lbl.className = 'btn btn-sm btn-ghost';
    lbl.textContent = state.profileSlots[s.idx] ? (state.lang === 'zh' ? '✓ 替换' : '✓ Replace') : (state.lang === 'zh' ? '+ 上传' : '+ Upload');
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.hidden = true;
    inp.addEventListener('change', async (e) => {
      if (!e.target.files[0]) return;
      const seq = projectSeq;
      const img = await fileToRgba(e.target.files[0]);
      if (seq !== projectSeq) return;
      state.profileSlots[s.idx] = img;
      renderProfileSlotsUI();
      renderPackedProfile();
    });
    lbl.appendChild(inp);
    actions.appendChild(lbl);

    if (state.profileSlots[s.idx]) {
      const dlSingle = document.createElement('button');
      dlSingle.className = 'btn btn-sm btn-ghost';
      dlSingle.title = '导出单武器侧视覆盖图 (64×110 / HD)';
      dlSingle.textContent = '⬇单格';
      dlSingle.addEventListener('click', async () => {
        const code = ($('unitCode').value || 'custom').trim();
        const singleImg = fitFrameToSlot(state.profileSlots[s.idx], { ...profOpts, scale: outScale, heightRatio: hRatio });
        const fn = `uniform_profile_${code}_WEAPON_${s.key}.png`;
        downloadBytes(await rgbaToPngBytes(singleImg), fn, 'image/png');
        showToast(`已导出单武器侧视图 ${fn} (${singleImg.width}×${singleImg.height})`);
      });
      actions.appendChild(dlSingle);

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

    card.appendChild(actions);
    grid.appendChild(card);
  }
}

function renderPackedProfile(update = true) {
  const scale = parseInt($('profScale').value, 10) || 1;
  const packed = packProfileStrip(state.profileSlots, {
    scale,
    targetHeight: parseInt($('profHeight').value, 10),
    footY: parseInt($('profFootY').value, 10),
    postureScale: $('profPostureScale').checked,
    autoFill: $('profAutoFill').checked,
    defringe: $('profDefringe').checked,
    removeBg: $('profRemoveBg').checked,
    bgTolerance: parseInt($('profBgTol').value, 10),
  });
  state.packedProfile = packed;
  $('profDimLabel').textContent = `(${packed.width}×${packed.height} · ${scale}×)`;
  blitRgbaToCanvas(packed, $('profileCanvas'), 'checker', 0, 0, packed.width, packed.height, 1);
  if (update) renderStudio();
}

async function buildCurrentUnitPackage() {
  const { code,layout,rows } = outputPlan(state);
  if (rows.some(r=>r.conflict)) throw Error('附图重名，请在清单取消冲突项 / Duplicate output');
  const seq = revision;
  const files = [];
  const weapons = rows.filter(r=>r.wt).map(r=>r.wt);
  let preview;
  for (const { name, wt, extra, skip, xml } of rows) {
    if (skip) continue;
    let data;
    if (xml) data = new TextEncoder().encode(generateSquadXml({code,weapons}));
    else if (extra) data = new Uint8Array(await extra.file.arrayBuffer());
    else {
      const img = wt ? renderWeaponSheet(wt) : state.syncedProfile || state.packedProfile;
      if (!img) throw Error('缺少图层 / Missing layer');
      if (wt && (!preview || wt === state.activeWeapon)) {
        const cell = img.width/6;
        preview = document.createElement('canvas');
        blitRgbaToCanvas(img,preview,$('bgSelect').value,cell,cell*4,cell,cell,1);
      }
      data = await rgbaToPngBytes(img);
    }
    if (revision !== seq) throw Error('项目已更改，请重新导出 / Project changed');
    files.push({name,data});
  }
  const pngCount = files.filter(f=>/\.png$/i.test(f.name)).length;
  return {code, files, pngCount, layout, preview};
}

function renderQueueUI() {
  const count = state.batchQueue.length;
  $('queueBox').classList.toggle('hidden', count === 0);
  $('lblQueueCount').textContent = String(count);
  $('btnExportQueue').disabled = count === 0;
  $('btnClearQueue').disabled = count === 0;
  const wrap = $('queueList');
  wrap.innerHTML = '';
  state.batchQueue.forEach((item, idx) => {
    const chip = document.createElement('span');
    chip.className = 'queue-chip';
    chip.textContent = `uniform_${item.code} (${item.pngCount} PNG)`;
    if (item.preview) {
      item.preview.title = '1× ↔ 4×';
      item.preview.onclick = () => item.preview.classList.toggle('large');
      chip.prepend(item.preview);
    }
    const rm = document.createElement('button');
    rm.textContent = '✕';
    rm.addEventListener('click', () => {
      state.batchQueue.splice(idx, 1);
      renderQueueUI();
    });
    chip.appendChild(rm);
    wrap.appendChild(chip);
  });
}

function ensureWeaponOption(wt) {
  const sel = $('activeWeapon');
  if (![...sel.options].some((o) => o.value === wt)) {
    const opt = document.createElement('option');
    opt.value = wt;
    opt.textContent = `WEAPON_${wt}`;
    sel.appendChild(opt);
  }
}

function setPipelineModeUI(mode) {
  state.mode = mode;
  $('modeSwitch').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  $('modeBInputs').classList.toggle('hidden', mode !== 'masked');
  $('modeAInputs').classList.toggle('hidden', mode !== 'flat');
}

async function loadProject(files, hint = '', extras = []) {
  const seq = ++projectSeq;
  const decode = f => {
    if (seq !== projectSeq) throw Error('Cancelled');
    return fileToRgba(f.file || f);
  };
  let result;
  try { result = await importTemplate(files,decode); }
  catch (error) {
    if (seq !== projectSeq) return false;
    throw error;
  }
  const {project,mode,code,ignored} = result;
  if (ignored.length) {
    const entries = files.filter(f=>ignored.includes(f.name)).map(file=>({name:file.name,file}));
    const items = await inspectGroup({entries,code},()=>seq===projectSeq);
    if (!items) return false;
    extras = [...extras,...selectLayers(items,null,code || '').extras];
  }
  if (seq !== projectSeq) return false;
  resetProject();
  Object.assign(state,project,{extras,sourceCode:hint || code || ''});
  setPipelineModeUI(mode);
  $('unitCode').value = state.sourceCode || 'custom_inf';
  const keys = Object.keys(mode === 'flat' ? state.flatSheets : state.weaponLayers);
  keys.forEach(ensureWeaponOption);
  $('activeWeapon').value = hint && keys.includes('NONE') ? 'NONE' : keys.find(k=>k!=='NONE') || 'NONE';
  syncWeaponStyleUI($('activeWeapon').value);
  const warn = mode === 'flat' && !state.flatSheets.NONE ? ' · 缺空手表，不能差分 / No NONE' : '';
  $('tplStatus').textContent = `${state.sourceCode || 'PNG'} · ${mode} · ${keys.length} 武器表 / sheets · ${extras.length} 附图 / extras${warn}`;
  renderStudio();
  return true;
}

function syncControls() {
  for (const [id,label,places] of [['camoScale','lblScale',1],['helmetBoost','lblHelmet',2],
    ['flatContrast','lblFlatContrast',2],['texScale','lblTexScale',2]]) {
    $(label).textContent = Number($(id).value).toFixed(places);
  }
  const texture = $('camoMode').value === 'texture';
  $('camoProcBox').classList.toggle('hidden',texture);
  $('camoTexBox').classList.toggle('hidden',!texture);
  $('customHeadgearBox').classList.toggle('hidden',$('headgearSelect').value !== 'custom');
  syncWeaponStyleUI($('activeWeapon').value);
}

function restoreDraft(saved,applyControls) {
  resetProject();
  Object.assign(state,saved.data);
  isDemo = saved.isDemo;
  setPipelineModeUI(state.mode);
  [...Object.keys(state.flatSheets),...Object.keys(state.weaponLayers),state.activeWeapon].forEach(ensureWeaponOption);
  applyControls();
  $('tplStatus').textContent = saved.label;
  $('lblProfH').textContent = $('profHeight').value;
  $('lblProfFoot').textContent = $('profFootY').value;
  $('lblBgTol').textContent = $('profBgTol').value;
  syncControls();
  updateLayout();
  renderProfileSlotsUI();
  renderPackedProfile(false);
  renderStudio();
}

function makeRecipe() {
  const cfg = getCurrentConfig();
  const { texture,textureScale,mode,helmetColor,...camo } = cfg.camo;
  const { code,rows } = outputPlan(state);
  const corrections = Object.keys(state.edits).filter(key=>key.startsWith(state.mode+'/') && state.edits[key].some(Boolean));
  const weapons = rows.filter(r=>r.wt).map(({wt})=>({name:wt,...getWeaponStyleFor(wt)}));
  return {
    format:'ff-recipe-1',code, mode:state.mode, camo, helmetColor, pantsColor:cfg.pantsColor,
    webbing:cfg.webbing, boots:cfg.boots, skin:cfg.skin, patch:cfg.patch, flatContrast:cfg.flatContrast,
    headgear:$('headgearSelect').value,
    weapons, keepProfileWeapons:$('profKeepWeapons').checked, camoTextureScale:textureScale,
    requires:{template:isDemo ? 'CC0_demo' : state.sourceCode, texture:mode==='texture', corrections},
  };
}

function applyRecipe(r) {
  const warnings = [];
  const expected = isDemo ? 'CC0_demo' : state.sourceCode;
  if (r.template && r.template !== expected) warnings.push('底模 / Base '+r.template);
  if (r.mode !== state.mode) warnings.push('模式 / Mode '+r.mode);
  if (r.texture) warnings.push(state.camoTexture ? '核对本机纹理 / Verify texture' : '缺纹理 / Missing texture');
  for (const key of r.corrections)
    warnings.push(key+'.edits '+(state.edits[key]?.some(Boolean) ? '核对版本 / Verify' : '缺失 / Missing'));
  state.seed = r.seed;
  state.weights = r.weights;
  state.colorCount = r.colors.length;
  $('unitCode').value = r.code;
  $('camoPreset').value = r.preset;
  $('camoMode').value = r.texture && state.camoTexture ? 'texture' : 'procedural';
  $('profKeepWeapons').checked = r.keep;
  $('headgearSelect').value = r.headgear;
  if (r.headgear !== 'none' && !getActiveHeadgearLayer()) {
    warnings.push(r.headgear);
    if (r.headgear !== 'custom') $('headgearSelect').value = 'none';
  }
  for (const [id,value] of Object.entries({camoPattern:r.pattern,camoScale:r.scale,helmetBoost:r.helmetBoost,
    texScale:r.textureScale,flatContrast:r.flatContrast,colWebbing:r.webbing,colBoots:r.boots,colSkin:r.skin,colPatch:r.patch}))
    $(id).value = value;
  r.colors.forEach((c,i)=>$('c'+i).value=c);
  for (const key of ['Helmet','Pants']) {
    const id = key.toLowerCase()+'Color';
    $('useSolid'+key).checked = Boolean(r[id]);
    if (r[id]) $(id).value = r[id];
  }
  state.weaponStyles = structuredClone(DEFAULT_WEAPON_STYLES);
  const available = outputPlan(state).rows.map(row=>row.wt);
  for (const {name,style,metal,furniture} of r.weapons) {
    if (!available.includes(name)) warnings.push(name);
    const ws = getWeaponStyleFor(name);
    if (style) Object.assign(ws,{style,metal:WEAPON_STYLES[style].metal,furniture:WEAPON_STYLES[style].furniture});
    if (metal) ws.metal = metal;
    if (furniture) ws.furniture = furniture;
  }
  syncControls();
  renderStudio();
  $('recipeStatus').textContent = (warnings.length ? '配色已套用，请核对 / Check '+warnings.join(', ') : '已套用 / Applied')+' · '+r.code;
}

function bindRecipes() {
  let units = [];
  const picker = $('pickRecipe');
  async function save(copy) {
    try {
      const recipe = makeRecipe(), txt = JSON.stringify(recipe,null,2);
      if (copy) {
        try {
          await navigator.clipboard.writeText(txt);
          showToast('已复制配方 / Copied');
          return;
        } catch { /* file:// or clipboard permission unavailable */ }
      }
      downloadBytes(new TextEncoder().encode(txt),recipe.code+'.ffrecipe','application/json');
      $('recipeStatus').textContent = '已保存参数，不含底图、纹理和分区修正 / Settings only';
    } catch (error) { showToast(error.message); }
  }
  $('btnCopyJson').onclick = ()=>save(true);
  $('saveRecipe').onclick = ()=>save(false);
  $('readRecipe').onchange = async e=>{
    const file = e.target.files[0], seq = projectSeq;
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error('配方超过 5 MB / Recipe too large');
      const parsed = readUnits(JSON.parse(await file.text()));
      if (seq !== projectSeq) return;
      units = parsed;
      picker.replaceChildren();
      units.forEach((u,i)=>{
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = u.code;
        picker.append(opt);
      });
      picker.hidden = units.length < 2;
      applyRecipe(units[0]);
    } catch(err) { $('recipeStatus').textContent = err.message; }
  };
  picker.onchange = ()=>applyRecipe(units[+picker.value]);
}

// ---------- Wire Events ----------
function bindEvents() {
  $('layout').addEventListener('change', updateLayout);
  $('newProject').addEventListener('click', () => {
    resetProject();
    $('unitCode').value = 'custom_inf';
    renderStudio();
  });
  editor = bindEditor(state, renderStudio, showToast);
  bindLibrary(loadProject,()=>projectSeq++,showToast);
  draft = bindDraft(state,()=>({isDemo, label:$('tplStatus').textContent}),restoreDraft);
  bindRecipes();
  $('unitCode').addEventListener('input',refreshReview);
  for (const id of ['layout','chkSyncProfile','chkEmitXml']) $(id).addEventListener('change',refreshReview);
  $('profKeepWeapons').addEventListener('change',renderStudio);
  $('inSmartFiles').addEventListener('change', e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (files.length) loadProject(files).catch(err=>showToast(err.message));
  });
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
    refreshReview();
  });

  async function loadOriginalDemo(silentFallback = false) {
    if (!originalDemo) return false;
    const button = $('loadOriginal');
    const seq = ++projectSeq;
    if (button) button.disabled = true;
    try {
      const files = await Promise.all(demoFiles(originalDemo).map(async name => {
        const response = await fetch('./original/' + encodeURIComponent(name));
        if (!response.ok) throw Error(name + ' · ' + response.status);
        return new File([await response.blob()], name, { type: 'image/png' });
      }));
      if (seq !== projectSeq) return false;
      if (await loadProject(files, originalDemo.code)) {
        if (state.flatSheets.RIFLE) {
          $('activeWeapon').value = 'RIFLE';
          syncWeaponStyleUI('RIFLE');
          renderStudio();
        }
        $('tplStatus').textContent += ' · ' + originalDemo.credit;
        $('unitCode').value = 'custom_inf';
        refreshReview();
        return true;
      }
      return false;
    } catch (error) {
      if (silentFallback) {
        loadDemo(1);
        return false;
      }
      showToast('原版示例加载失败 / Demo unavailable · ' + error.message);
      return false;
    } finally {
      if (button) button.disabled = false;
    }
  }

  if (originalDemo) {
    const button = $('loadOriginal');
    $('originalCredit').textContent = originalDemo.credit + ' · ' + originalDemo.terms;
    $('originalDemoBox').hidden = false;
    button.onclick = () => loadOriginalDemo(false);
  }
  window.__loadOriginalDemo = loadOriginalDemo;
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

  // Individual layer imports append to a project, never to the demo body.
  const fields = {
    inBaseGray: 'baseGray', inMaskId: 'maskId', inFlatHelmetMask: 'flatHelmetMask',
    inFlatProfile: 'flatProfile', inProfGray: 'profileBaseGray', inProfMask: 'profileMaskId',
    inFlatNone: 'NONE', inFlatWeap: 'weapon', inWeapGray: 'grayImg', inWeapMask: 'maskImg',
  };
  for (const [id, key] of Object.entries(fields)) {
    $(id).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = '';
      const wt = $('activeWeapon').value;
      const seq = projectSeq;
      try {
        const img = await fileToRgba(file);
        if (seq !== projectSeq) return;
        const profile = /profile/i.test(key);
        if (profile) checkProfile(img);
        else checkGameSheet(img);
        if ((key.endsWith('Img') || key === 'weapon') && wt === 'NONE') throw new Error('请选择武器 / Select a weapon');
        if (isDemo) resetProject();
        if (profile && key !== 'flatProfile') {
          const other = key === 'profileBaseGray' ? state.profileMaskId : state.profileBaseGray;
          if (other && other.width !== img.width) throw new Error('侧视图尺寸不一致 / Profile size mismatch');
        } else if (!profile) {
          const layers = state.mode === 'flat' ? [...Object.values(state.flatSheets), state.flatHelmetMask]
            : [state.baseGray, state.maskId, ...Object.values(state.weaponLayers).flatMap(l => [l.grayImg, l.maskImg])];
          checkGameSheet(img, ...layers);
        }
        if (key === 'NONE' || key === 'weapon') {
          const slot = key === 'NONE' ? 'NONE' : wt;
          delete state.edits['flat/'+slot];
          state.flatSheets[slot] = img;
          if (key === 'NONE' && !state.flatSheets[wt]) {
            $('activeWeapon').value = 'NONE';
            syncWeaponStyleUI('NONE');
          }
        } else if (key.endsWith('Img')) {
          delete state.edits['masked/'+wt];
          (state.weaponLayers[wt] ??= {})[key] = img;
        } else {
          if (key === 'baseGray' || key === 'maskId')
            for (const k of Object.keys(state.edits)) if (k.startsWith('masked/')) delete state.edits[k];
          state[key] = img;
        }
        if (state.mode === 'masked' && state.baseGray && state.maskId && !state.weaponLayers[wt]?.grayImg) {
          $('activeWeapon').value = 'NONE';
          syncWeaponStyleUI('NONE');
        }
        $('tplStatus').textContent = `已添加图层 / Added ${file.name}`;
        renderStudio();
      } catch (error) { showToast(error.message); }
    });
  }
  for (const [id, key] of [['inHgGray', 'grayImg'], ['inHgMask', 'maskImg']]) {
    $(id).addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      const seq = projectSeq;
      try {
        const img = await fileToRgba(file);
        if (seq !== projectSeq) return;
        checkGameSheet(img, state.baseGray, ...Object.values(state.flatSheets));
        state.customHeadgear[key] = img;
        $('headgearSelect').value = 'custom';
        renderStudio();
      } catch (error) { showToast(error.message); }
    });
  }

  // Add custom weapon slot
  $('btnAddWeapon').addEventListener('click', () => {
    $('customWeaponRow').classList.toggle('hidden');
    $('inCustomWeaponName').focus();
  });
  $('btnConfirmWeapon').addEventListener('click', () => {
    const raw = ($('inCustomWeaponName').value || '').trim().toUpperCase().replace(/^WEAPON_/, '').replace(/[^A-Z0-9_]/g, '');
    if (!raw) return showToast('请输入合法英文/数字武器代号，如 RIFLE_TYPE_95');
    const sel = $('activeWeapon');
    if (![...sel.options].some((o) => o.value === raw)) {
      const opt = document.createElement('option');
      opt.value = raw;
      opt.textContent = `WEAPON_${raw}`;
      sel.appendChild(opt);
    }
    sel.value = raw;
    syncWeaponStyleUI(raw);
    $('inCustomWeaponName').value = '';
    $('customWeaponRow').classList.add('hidden');
    renderStudio();
    showToast(`已新增并切换到 WEAPON_${raw}`);
  });

  // Auto-sample palette from profile
  $('inProfileSample').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const seq = projectSeq;
    const img = await fileToRgba(e.target.files[0]);
    if (seq !== projectSeq) return;
    const ext = extractPaletteFromProfile(img);
    state.colorCount = ext.colors.length;
    state.weights = null;
    $('camoPreset').value = '';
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
    const seq = projectSeq;
    const texture = await fileToRgba(e.target.files[0]);
    if (seq !== projectSeq) return;
    state.camoTexture = texture;
    $('camoMode').value = 'texture';
    $('camoProcBox').classList.add('hidden');
    $('camoTexBox').classList.remove('hidden');
    renderStudio();
    showToast(`已切换为自定义迷彩图 (${state.camoTexture.width}×${state.camoTexture.height})`);
  });

  $('btnResetProcCamo').addEventListener('click', () => {
    $('camoMode').value = 'procedural';
    $('camoProcBox').classList.remove('hidden');
    $('camoTexBox').classList.add('hidden');
    renderStudio();
  });

  $('camoMode').addEventListener('change', () => {
    const isTex = $('camoMode').value === 'texture';
    $('camoProcBox').classList.toggle('hidden', isTex);
    $('camoTexBox').classList.toggle('hidden', !isTex);
    renderStudio();
  });

  $('camoPreset').addEventListener('change', (e) => {
    $('camoMode').value = 'procedural';
    $('camoProcBox').classList.remove('hidden');
    $('camoTexBox').classList.add('hidden');
    loadCamoPreset(e.target.value);
  });
  $('weaponStyle').addEventListener('change', (e) => loadWeaponStyle(e.target.value));
  $('activeWeapon').addEventListener('change', (e) => {
    syncWeaponStyleUI(e.target.value);
    renderStudio();
  });
  $('headgearSelect').addEventListener('change', () => {
    $('customHeadgearBox').classList.toggle('hidden', $('headgearSelect').value !== 'custom');
    renderStudio();
  });
  ['colWMetal', 'colWFurn'].forEach((id) => {
    const syncCol = () => {
      const wt = $('activeWeapon').value;
      const ws = getWeaponStyleFor(wt);
      ws.metal = $('colWMetal').value;
      ws.furniture = $('colWFurn').value;
      renderStudio();
    };
    $(id).addEventListener('input', syncCol);
    $(id).addEventListener('change', syncCol);
  });

  ['camoPattern', 'useSolidHelmet', 'helmetColor', 'useSolidPants', 'pantsColor', 'colWebbing', 'colSkin', 'colBoots', 'colPatch', 'c0', 'c1', 'c2', 'c3', 'c4', 'bgSelect', 'zoomSelect'].forEach((id) => {
    $(id).addEventListener('input', () => {
      if (id !== 'bgSelect' && id !== 'zoomSelect') $('camoPreset').value = '';
      if (id === 'camoPattern' || /^c[0-4]$/.test(id) && +id[1] >= state.colorCount) {
        if (state.colorCount < 5) state.weights = null;
        state.colorCount = 5;
      }
      renderStudio();
    });
    $(id).addEventListener('change', renderStudio);
  });
  $('camoScale').addEventListener('input', () => { $('camoPreset').value = ''; $('lblScale').textContent = parseFloat($('camoScale').value).toFixed(1); renderStudio(); });
  $('texScale').addEventListener('input', () => { $('lblTexScale').textContent = parseFloat($('texScale').value).toFixed(2); renderStudio(); });
  $('helmetBoost').addEventListener('input', () => { $('lblHelmet').textContent = parseFloat($('helmetBoost').value).toFixed(2); renderStudio(); });
  $('flatContrast').addEventListener('input', () => { $('lblFlatContrast').textContent = parseFloat($('flatContrast').value).toFixed(2); renderStudio(); });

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
    let pkg;
    try { pkg = await buildCurrentUnitPackage(); } catch (error) { return showToast(error.message); }
    if (!pkg.pngCount) return showToast('没有可导出的贴图，请先加载底模');
    const zip = buildZip(pkg.files);
    downloadBytes(zip, `uniform_${pkg.code}.zip`, 'application/zip');
    showToast(`已导出 uniform_${pkg.code}.zip (${pkg.files.length} 个文件)`);
  });

  $('btnAddQueue').addEventListener('click', async () => {
    let pkg;
    try { pkg = await buildCurrentUnitPackage(); } catch (error) { return showToast(error.message); }
    if (!pkg.pngCount) return showToast('请先加载底模再加入队列');
    if (state.batchQueue.some(q => q.layout !== pkg.layout)) return showToast('请用相同的目录结构加入合集 / Layout mismatch');
    const existIdx = state.batchQueue.findIndex(q => q.code.toLowerCase() === pkg.code.toLowerCase());
    if (existIdx >= 0) state.batchQueue[existIdx] = pkg;
    else state.batchQueue.push(pkg);
    renderQueueUI();
    showToast(`${existIdx >= 0 ? '已更新' : '已加入'}批量队列 uniform_${pkg.code}`);
  });

  $('btnExportQueue').addEventListener('click', () => {
    if (!state.batchQueue.length) return;
    const merged = new Map();
    for (const item of state.batchQueue) {
      for (const f of item.files) merged.set(f.name, f);
    }
    const zip = buildZip([...merged.values()]);
    downloadBytes(zip, `ff_faction_pack_${state.batchQueue.length}units.zip`, 'application/zip');
    showToast(`已导出阵营合集 ZIP（共 ${state.batchQueue.length} 套兵种、${merged.size} 个文件）`);
  });

  $('btnClearQueue').addEventListener('click', () => {
    state.batchQueue = [];
    renderQueueUI();
    showToast('已清空批量队列');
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
      $('btnSendToStudio').disabled = false;
      $('btnDlWeapDiff').disabled = false;
      $('btnDlWeapMask').disabled = false;
    } catch (err) {
      showToast(err.message);
    }
  });
  $('btnSendToStudio').addEventListener('click', () => {
    if (!state.extResult) return;
    const wt = $('activeWeapon').value === 'NONE' ? 'RIFLE' : $('activeWeapon').value;
    try { checkGameSheet(state.extResult.diffImg, state.baseGray); } catch (error) { return showToast(error.message); }
    delete state.edits['masked/'+wt];
    state.weaponLayers[wt] = { grayImg: state.extResult.diffImg, maskImg: state.extResult.maskImg };
    $('activeWeapon').value = wt;
    syncWeaponStyleUI(wt);
    // Switch to Studio tab
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'studio'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-studio'));
    if (state.mode !== 'masked' && state.baseGray) {
      state.mode = 'masked';
      $('modeSwitch').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'masked'));
      $('modeBInputs').classList.remove('hidden');
      $('modeAInputs').classList.add('hidden');
    }
    renderStudio();
    showToast(`已将提取的武器层注入 WEAPON_${wt}，可直接在工坊调色预览！`);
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
  $('inSplitStrip').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    const seq = projectSeq;
    const stripImg = await fileToRgba(e.target.files[0]);
    if (seq !== projectSeq) return;
    try { checkProfile(stripImg); } catch (error) { return showToast(error.message); }
    const split = splitProfileStrip(stripImg);
    const cnt = Object.keys(split).length;
    if (!cnt) return showToast('未检测到有效人物槽位，请确认是 16 格侧视图');
    state.profileSlots = split;
    renderProfileSlotsUI();
    renderPackedProfile();
    showToast(`已拆解出 ${cnt} 个有效槽位，现在可逐格替换二战残留或坏图！`);
  });
  $('btnClearSlots').addEventListener('click', () => {
    state.profileSlots = {};
    renderProfileSlotsUI();
    renderPackedProfile();
    showToast('已清空所有侧视槽位');
  });
  $('btnApplyStudioCamo').addEventListener('click', () => {
    if (!state.packedProfile || !Object.keys(state.profileSlots).length) {
      return showToast('请先上传单帧图或拆解一张 16 格侧视图');
    }
    const cfg = getCurrentConfig('RIFLE');
    const redressed = redressProfileFlat({
      profileImg: state.packedProfile,
      keepWeapons: $('profKeepWeapons').checked,
      ...cfg,
    });
    state.flatProfile = state.packedProfile;
    state.packedProfile = redressed;
    blitRgbaToCanvas(redressed, $('profileCanvas'), 'checker', 0, 0, redressed.width, redressed.height, 1);
    renderStudio();
    showToast('已按工坊当前迷彩、上下装与头盔配色重绘 16 格侧视图！');
  });
  ['profHeight', 'profFootY', 'profAutoFill', 'profDefringe', 'profRemoveBg', 'profBgTol', 'profScale', 'profPostureScale'].forEach((id) => {
    const onProfChange = () => {
      $('lblProfH').textContent = $('profHeight').value;
      $('lblProfFoot').textContent = $('profFootY').value;
      $('lblBgTol').textContent = $('profBgTol').value;
      renderProfileSlotsUI();
      renderPackedProfile();
    };
    $(id).addEventListener('input', onProfChange);
    $(id).addEventListener('change', onProfChange);
  });
  $('btnExportProfile').addEventListener('click', async () => {
    if (!state.packedProfile || !Object.keys(state.profileSlots).length) return showToast('请先上传至少一张单帧图或拆解一张 16 格图');
    const code = ($('unitCode').value || 'custom').trim();
    downloadBytes(await rgbaToPngBytes(state.packedProfile), `uniform_profile_${code}.png`, 'image/png');
    showToast(`已导出 uniform_profile_${code}.png (${state.packedProfile.width}×${state.packedProfile.height})`);
  });

  bindAudit();
}

// Init
bindEvents();
applyLang();
loadCamoPreset('arid_digital');
if (originalDemo && window.__loadOriginalDemo) {
  window.__loadOriginalDemo(true);
} else {
  loadDemo(1);
}
setInterval(() => {
  if (state.playing && state.rendered) {
    state.frameCol = (state.frameCol + 1) % 6;
    drawAnimFrames();
  }
}, 240);
