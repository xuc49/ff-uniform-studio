// FF-Uniform-Studio Interactive Web Application (Zero-dependency ES Module)
import { CAMO_PRESETS, extractPaletteFromProfile } from '../core/camo.js';
import { redressFlat, redressMasked, redressProfileFlat, redressProfileMasked, WEAPON_STYLES } from '../core/redress.js';
import { extractWeaponDiff } from '../core/weapon-diff.js';
import { PROFILE_SLOTS, packProfileStrip, splitProfileStrip, fitFrameToSlot } from '../core/profile-packer.js';
import { auditBatch, auditModReferences } from '../core/auditor.js';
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
    flatHelmetMask: '可选 helmet_mask.png',
    flatProfileFile: '可选 uniform_profile.png',
    flatContrast: '底模阴影柔化 / 明度对比',
    confirmAddWeap: '添加武器槽',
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
    secGear: '头盔 · 帽饰 · 上下装 · 装具 · 枪械（按武器独立配色）',
    helmetBoost: '头盔迷彩提亮',
    solidHelmet: '纯色头盔覆盖',
    headgearPreset: '帽饰叠加层',
    hgNone: '默认底模头盔',
    hgBoonie: '奔尼帽 / Boonie (演示)',
    hgBeret: '贝雷帽 / Beret (吃臂章色)',
    hgConical: '斗笠 / Conical (吃装具色)',
    hgCustom: '自定义上传帽饰 PNG',
    solidPants: '裤子独立纯色',
    webbing: '装具/背心',
    skin: '肤色',
    boots: '靴子',
    patch: '臂章/贝雷色',
    weaponStyle: '当前武器配色',
    wMetal: '金属',
    wFurn: '护木/托',
    exportCur: '导出当前透明 PNG',
    exportZip: '📦 一键导出实战兵种包 ZIP',
    copyJson: '复制 JSON 配方',
    syncProfileOpt: '🔗 同步换装 16 格侧视图',
    emitXmlOpt: '📄 附带可运行兵种 XML',
    addQueue: '➕ 加入阵营批量队列',
    exportQueue: '📦 导出队列合集 ZIP',
    clearQueue: '清空队列',
    syncedProfTitle: '联动 16 格侧视图实时预览 (uniform_profile)',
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
    sendToStudio: '→ 送入工坊预览',
    profTitle: '侧视图 16 槽位自动装配器 (1024×110)',
    profHint: '支持上传 AI 生图/截图单帧（自动魔棒去底）、或导入已有 16 格图拆解替换二战穿帮槽位；自动统一身高与脚底基线 Y=107。',
    importStrip: '✂️ 导入已有 16 格图拆解',
    applyStudioCamo: '🎨 套用工坊当前迷彩重绘',
    clearSlots: '清空全部',
    exportProf: '导出 uniform_profile.png',
    autoFill: '智能补齐未传槽位（防二战穿帮）',
    defringe: '自动清理半透明白边',
    removeBg: '✨ 自动魔棒抠纯色底',
    bgTol: '抠底容差',
    postureScale: '🧎 跪姿(12)/坐姿(15)自适应身高',
    keepWeapOpt: '换迷彩时保留侧视原枪械细节（关闭则随工坊枪械配色重绘）',
    profScale: '输出倍率 (兼容 FF Plus)',
    profPreview: '成品 16 格预览',
    auditTitle: 'Mod 步兵贴图一键体检器',
    auditHint: '支持多选 PNG 或直接选整个 Mod/Uniforms 目录（若同时包含 Data/*.txt，将自动联动检查缺图引用与未引用死图）。',
    selectAuditFiles: '📂 选择 PNG / TXT 体检',
    selectAuditDir: '📁 整目录一键体检',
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
    flatHelmetMask: 'Optional helmet_mask.png',
    flatProfileFile: 'Optional uniform_profile.png',
    flatContrast: 'Shadow Softening / Contrast',
    confirmAddWeap: 'Add Weapon Slot',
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
    secGear: 'Helmet · Headgear · Pants · Gear · Per-Weapon Finish',
    helmetBoost: 'Helmet Brightness',
    solidHelmet: 'Solid Helmet Color',
    headgearPreset: 'Headgear Overlay',
    hgNone: 'Default Template Helmet',
    hgBoonie: 'Boonie Hat (Demo)',
    hgBeret: 'Beret (Uses Patch Color)',
    hgConical: 'Conical Hat (Uses Webbing)',
    hgCustom: 'Custom Headgear PNG',
    solidPants: 'Solid Trousers Color',
    webbing: 'Webbing',
    skin: 'Skin',
    boots: 'Boots',
    patch: 'Patch / Beret',
    weaponStyle: 'Weapon Finish',
    wMetal: 'Metal',
    wFurn: 'Stock/Guard',
    exportCur: 'Export Current PNG',
    exportZip: '📦 Export Battle-Ready Squad ZIP',
    copyJson: 'Copy Recipe JSON',
    syncProfileOpt: '🔗 Sync 16-Slot Side Profile',
    emitXmlOpt: '📄 Include Squad XML (.txt)',
    addQueue: '➕ Add to Faction Queue',
    exportQueue: '📦 Export Faction ZIP',
    clearQueue: 'Clear Queue',
    syncedProfTitle: 'Synced 16-Slot Side Profile Preview (uniform_profile)',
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
    sendToStudio: '→ Send to Studio',
    profTitle: '16-Slot Side Profile Packer (1024×110)',
    profHint: 'Upload AI/raw frames (auto magic-wand BG removal) or split an existing 16-slot strip to replace WW2 leftover slots.',
    importStrip: '✂️ Split Existing 16-Slot Strip',
    applyStudioCamo: '🎨 Apply Studio Camo to Strip',
    clearSlots: 'Clear All',
    exportProf: 'Export uniform_profile.png',
    autoFill: 'Auto-fill missing slots (zero WW2 leftovers)',
    defringe: 'Auto-defringe white halo edges',
    removeBg: '✨ Auto magic-wand BG removal',
    bgTol: 'BG Tolerance',
    postureScale: '🧎 Kneel(12)/Sit(15) posture height',
    keepWeapOpt: 'Keep original side-view weapon details when applying camo',
    profScale: 'Output Scale (FF Plus HD)',
    profPreview: '16-Slot Output Preview',
    auditTitle: 'Mod Infantry Sprite Auditor',
    auditHint: 'Select PNGs or an entire Mod/Uniforms folder (include Data/*.txt to also cross-check missing refs & orphan files).',
    selectAuditFiles: '📂 Select PNG / TXT',
    selectAuditDir: '📁 Audit Whole Folder',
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
      colors: [$('c0').value, $('c1').value, $('c2').value, $('c3').value, $('c4').value],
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

function renderWeaponSheet(wt) {
  const cfg = getCurrentConfig(wt);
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
      helmetMask: state.flatHelmetMask,
      flatOptions: { splitFurnitureByLum: wt === 'RIFLE' || wt.startsWith('RIFLE_') },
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

  const sProf = renderSyncedProfileSheet();
  state.syncedProfile = sProf;
  if (sProf) {
    blitRgbaToCanvas(sProf, $('syncProfileCanvas'), bg, 0, 0, sProf.width, sProf.height, 1);
    $('syncProfileInfo').textContent = `${sProf.width}×${sProf.height} (${sProf.width / 1024}×) · 16 Slots Synced`;
  } else {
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

function loadDemo(scale) {
  const demo = generateCC0DemoTemplate(scale);
  state.baseGray = demo.baseGray;
  state.maskId = demo.maskId;
  state.profileBaseGray = demo.profileBaseGray;
  state.profileMaskId = demo.profileMaskId;
  state.weaponLayers = demo.weaponLayers;
  state.headgearLayers = demo.headgearLayers;
  state.flatSheets = demo.flatSheets;
  state.flatProfile = demo.profileFlat;
  syncWeaponStyleUI($('activeWeapon').value);
  renderStudio();
  showToast(state.lang === 'zh' ? `已加载 CC0 原创演示底模 (${scale}×, 含俯视30帧 + 侧视16格)` : `Loaded CC0 Demo (${scale}×, Top-Down + 16-Slot Profile)`);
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
      state.profileSlots[s.idx] = await fileToRgba(e.target.files[0]);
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

function renderPackedProfile() {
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
}

async function buildCurrentUnitPackage() {
  const code = ($('unitCode').value || 'custom').trim();
  const files = [];
  const available =
    state.mode === 'masked'
      ? ['NONE', ...Object.keys(state.weaponLayers)]
      : Object.keys(state.flatSheets);
  const exportedWeapons = [];
  for (const wt of [...new Set(available)]) {
    const img = renderWeaponSheet(wt);
    if (!img) continue;
    exportedWeapons.push(wt);
    files.push({ name: `uniform_${code}/uniform_game_${code}_WEAPON_${wt}.png`, data: await rgbaToPngBytes(img) });
  }
  const profToPack = $('chkSyncProfile').checked
    ? (renderSyncedProfileSheet() || (Object.keys(state.profileSlots).length ? state.packedProfile : null))
    : (Object.keys(state.profileSlots).length ? state.packedProfile : null);
  if (profToPack) {
    files.push({ name: `uniform_${code}/uniform_profile_${code}.png`, data: await rgbaToPngBytes(profToPack) });
  }
  const pngCount = files.length;
  if ($('chkEmitXml').checked && exportedWeapons.length) {
    const xml = generateSquadXml({ code, weapons: exportedWeapons });
    files.push({ name: `Data/Infantry/${code}-Infantry Section.txt`, data: new TextEncoder().encode(xml) });
  }
  return { code, files, pngCount };
}

function renderQueueUI() {
  const count = state.batchQueue.length;
  $('lblQueueCount').textContent = String(count);
  $('btnExportQueue').disabled = count === 0;
  $('btnClearQueue').disabled = count === 0;
  const wrap = $('queueList');
  wrap.innerHTML = '';
  state.batchQueue.forEach((item, idx) => {
    const chip = document.createElement('span');
    chip.className = 'queue-chip';
    chip.innerHTML = `<b>uniform_${item.code}</b> (${item.pngCount} PNG)`;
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
  $('inFlatHelmetMask').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.flatHelmetMask = await fileToRgba(e.target.files[0]);
    showToast('已加载扁平底模 helmet_mask.png');
    renderStudio();
  });
  $('inFlatProfile').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.flatProfile = await fileToRgba(e.target.files[0]);
    showToast(`已加载联动侧视图 (${state.flatProfile.width}×${state.flatProfile.height})`);
    renderStudio();
  });
  $('inProfGray').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.profileBaseGray = await fileToRgba(e.target.files[0]);
    showToast(`已加载侧视 profile_gray (${state.profileBaseGray.width}×${state.profileBaseGray.height})`);
    renderStudio();
  });
  $('inProfMask').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.profileMaskId = await fileToRgba(e.target.files[0]);
    showToast(`已加载侧视 profile_mask (${state.profileMaskId.width}×${state.profileMaskId.height})`);
    renderStudio();
  });
  $('inHgGray').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.customHeadgear.grayImg = await fileToRgba(e.target.files[0]);
    $('headgearSelect').value = 'custom';
    showToast('已加载自定义 headgear_gray.png');
    renderStudio();
  });
  $('inHgMask').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    state.customHeadgear.maskImg = await fileToRgba(e.target.files[0]);
    showToast('已加载自定义 headgear_mask.png');
    renderStudio();
  });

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
    $(id).addEventListener('input', renderStudio);
    $(id).addEventListener('change', renderStudio);
  });
  $('camoScale').addEventListener('input', () => { $('lblScale').textContent = parseFloat($('camoScale').value).toFixed(1); renderStudio(); });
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
    const pkg = await buildCurrentUnitPackage();
    if (!pkg.pngCount) return showToast('没有可导出的贴图，请先加载底模');
    const zip = buildZip(pkg.files);
    downloadBytes(zip, `uniform_${pkg.code}.zip`, 'application/zip');
    showToast(`已打包导出实战兵种包 uniform_${pkg.code}.zip (${pkg.files.length} 个文件)`);
  });

  $('btnAddQueue').addEventListener('click', async () => {
    const pkg = await buildCurrentUnitPackage();
    if (!pkg.pngCount) return showToast('请先加载底模再加入队列');
    const existIdx = state.batchQueue.findIndex((q) => q.code === pkg.code);
    if (existIdx >= 0) state.batchQueue[existIdx] = pkg;
    else state.batchQueue.push(pkg);
    renderQueueUI();
    showToast(`已加入批量队列：uniform_${pkg.code}（修改制服代号可继续添加下一兵种）`);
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

  $('btnCopyJson').addEventListener('click', async () => {
    const cfg = getCurrentConfig();
    const available =
      state.mode === 'masked'
        ? ['NONE', ...Object.keys(state.weaponLayers)]
        : Object.keys(state.flatSheets);
    const weapons = [...new Set(available)].map((wt) => {
      if (wt === 'NONE') return { name: 'NONE' };
      const ws = getWeaponStyleFor(wt);
      return { name: wt, style: ws.style, metal: ws.metal, furniture: ws.furniture };
    });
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
      pantsColor: cfg.pantsColor,
      webbing: cfg.webbing,
      skin: cfg.skin,
      boots: cfg.boots,
      patch: cfg.patch,
      weapons,
    };
    const txt = JSON.stringify(recipe, null, 2);
    try {
      await navigator.clipboard.writeText(txt);
      showToast('已复制完整 JSON 配方（含各武器独立配色）到剪贴板！');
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
    const stripImg = await fileToRgba(e.target.files[0]);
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
    state.packedProfile = redressed;
    state.flatProfile = redressed;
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

  // Tab 4: Auditor (supports PNGs + optional TXT cross-reference check & whole folder!)
  async function runAuditFiles(fileList) {
    const files = [...fileList];
    if (!files.length) return;
    const pngEntries = [];
    const txtEntries = [];
    for (const f of files) {
      const rel = f.webkitRelativePath || f.name;
      const low = f.name.toLowerCase();
      if (low.endsWith('.png')) {
        try {
          pngEntries.push({ name: rel, img: await fileToRgba(f) });
        } catch {
          // Ignore corrupt non-PNG silently here; reported if needed
        }
      } else if (low.endsWith('.txt')) {
        txtEntries.push({ name: rel, text: await f.text() });
      }
    }
    const res = auditBatch(pngEntries);
    const refRes = txtEntries.length ? auditModReferences(txtEntries, pngEntries.map((e) => e.name)) : null;
    const totalErr = res.errors + (refRes ? refRes.issues.filter((i) => i.level === 'error').length : 0);
    const totalWarn = res.warnings + (refRes ? refRes.issues.filter((i) => i.level === 'warn').length : 0);

    $('auditSummary').innerHTML = `
      <div class="stat-pill">PNG 总计: <b>${res.total}</b></div>
      ${refRes ? `<div class="stat-pill">TXT 配置: <b>${refRes.txtCount}</b></div>` : ''}
      <div class="stat-pill ${totalErr ? 'err' : 'ok'}">严重错误 / Errors: <b>${totalErr}</b></div>
      <div class="stat-pill ${totalWarn ? 'warn' : 'ok'}">警告 / Warnings: <b>${totalWarn}</b></div>
      <div class="stat-pill">重复组 / Duplicates: <b>${res.duplicateGroups.length}</b></div>
    `;

    if (refRes) {
      const refIssuesHtml = refRes.issues.length
        ? `<ul>${refRes.issues.map((i) => `<li style="color:${i.level === 'error' ? '#ff8b8b' : '#ffd479'}">[${i.level}] ${i.msg}</li>`).join('')}</ul>`
        : '<div style="color:#6ee7a0">✓ 所有 TXT 制服引用均匹配成功！</div>';
      const orphanHtml = (refRes.orphanFolders.length || refRes.orphanRoots.length)
        ? `<div class="muted" style="margin-top:6px">未引用死目录 (${refRes.orphanFolders.length}): ${refRes.orphanFolders.slice(0, 12).join(', ') || '无'} · 未引用散图 (${refRes.orphanRoots.length}): ${refRes.orphanRoots.slice(0, 12).join(', ') || '无'}</div>`
        : '';
      $('auditRefWrap').innerHTML = `<div class="ref-box"><b>跨文件引用核查（Data/*.txt ↔ Uniforms PNG）</b>${refIssuesHtml}${orphanHtml}</div>`;
    } else {
      $('auditRefWrap').innerHTML = '';
    }

    const rowsHtml = res.reports
      .map((r) => {
        const iss = r.issues.length
          ? r.issues.map((i) => `<span style="color:${i.level === 'error' ? '#ff8b8b' : '#ffd479'}">[${i.level}] ${i.msg}</span>`).join('<br/>')
          : '<span style="color:#6ee7a0">✓ OK</span>';
        return `<tr><td>${r.name}</td><td>${r.width}×${r.height}</td><td>${r.kind}</td><td>${r.populatedCells}/${r.totalCells}</td><td>${r.whiteFringePx}</td><td>${iss}</td></tr>`;
      })
      .join('');
    $('auditTableWrap').innerHTML = `<table class="audit-table"><thead><tr><th>文件</th><th>尺寸</th><th>类型</th><th>有效格</th><th>白边px</th><th>诊断</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
  }

  $('inAuditFiles').addEventListener('change', (e) => runAuditFiles(e.target.files));
  $('inAuditDir').addEventListener('change', (e) => runAuditFiles(e.target.files));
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
