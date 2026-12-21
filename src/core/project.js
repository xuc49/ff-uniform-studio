// Shared import rules and relative paths for overlays merged into an existing Mod.
import { detectSpriteKind } from './auditor.js';

export function checkCode(code) {
  if (typeof code !== 'string' || !/^[\p{L}\p{N}_-][\p{L}\p{N}_ -]*$/u.test(code) || code.trim() !== code)
    throw new Error('代号仅可使用文字、数字、空格、下划线和短横线 / Invalid code');
  return code;
}

export function unitPaths(code, layout = 'mod') {
  checkCode(code);
  if (!['mod', 'assets'].includes(layout)) throw new Error('Unknown layout: ' + layout);
  return {
    dir: (layout === 'mod' ? 'Images/Uniforms/' : '') + 'uniform_' + code,
    squad: layout === 'mod' ? `Data/Infantry/${code}-Infantry Section.txt` : null,
  };
}

export function checkGameSheet(img, ...layers) {
  if (detectSpriteKind(img.width, img.height).kind !== 'game_new')
    throw new Error(`${img.width}×${img.height} 仅可体检。换装需要 384×320 或等比整数倍 / Expected 6×5 sheet`);
  for (const layer of layers) {
    if (layer && (layer.width !== img.width || layer.height !== img.height))
      throw new Error('俯视图与图层尺寸不一致 / Layer size mismatch');
  }
}

export function checkProfile(img) {
  if (detectSpriteKind(img.width, img.height).kind !== 'profile_new')
    throw new Error('需要单行 16 格侧视图 / Expected a single 16-slot strip');
}

// Build a fresh project off-screen. A failed or ambiguous selection never alters
// the current buffers. Optional overrides are not interchangeable with a strip.
export async function importTemplate(files, decode) {
  const project = { flatSheets: {}, weaponLayers: {} };
  const ignored = [];
  const roles = new Set();
  const codes = new Set();
  let mode;
  function claim(role, pipeline) {
    if (roles.has(role)) throw new Error('重复图层 / Duplicate layer: ' + role);
    if (mode && mode !== pipeline) throw new Error('请分开导入灰模和扁平图 / Mixed pipelines');
    roles.add(role);
    mode = pipeline;
  }
  for (const file of files) {
    const name = file.name;
    if (!/\.png$/i.test(name)) continue;
    const kind = name.match(/^(base_gray|mask_id|profile_gray|profile_mask|helmet_mask)\.png$/i)?.[1].toLowerCase();
    const layer = name.match(/^WEAPON_([a-z0-9_]+)_(gray|mask)\.png$/i);
    const flat = name.match(/^(?:uniform_game_(.+?)_)?WEAPON_([a-z0-9_]+)\.png$/i);
    const profile = name.match(/^uniform_profile(?:_(.+))?\.png$/i);
    if (profile && /_WEAPON_|_inside_vehicle\.png$/i.test(name)) {
      ignored.push(name);
      continue;
    }
    if (!kind && !layer && !flat && !profile) {
      ignored.push(name);
      continue;
    }
    const img = await decode(file);
    if (kind) {
      const key = { base_gray: 'baseGray', mask_id: 'maskId', profile_gray: 'profileBaseGray',
        profile_mask: 'profileMaskId', helmet_mask: 'flatHelmetMask' }[kind];
      claim(key, kind === 'helmet_mask' ? 'flat' : 'masked');
      if (kind.startsWith('profile')) checkProfile(img);
      else checkGameSheet(img);
      project[key] = img;
    } else if (layer) {
      const wt = layer[1].toUpperCase();
      const key = layer[2].toLowerCase() + 'Img';
      claim(wt + '/' + key, 'masked');
      checkGameSheet(img);
      (project.weaponLayers[wt] ??= {})[key] = img;
    } else if (flat) {
      const wt = flat[2].toUpperCase();
      claim(wt, 'flat');
      checkGameSheet(img);
      if (flat[1]) codes.add(flat[1]);
      project.flatSheets[wt] = img;
    } else {
      claim('flatProfile', 'flat');
      checkProfile(img);
      if (profile[1]) codes.add(profile[1]);
      project.flatProfile = img;
    }
    if (codes.size > 1) throw new Error('一次只导入一个兵种 / Select one uniform at a time');
  }
  if (!mode) throw new Error('没有识别到标准文件名，请通过高级选项指定图层 / No recognized layers');
  if (mode === 'masked') {
    if (!project.baseGray || !project.maskId) throw new Error('需要 base_gray.png + mask_id.png');
    checkGameSheet(project.baseGray, project.maskId);
    for (const layer of Object.values(project.weaponLayers)) {
      if (!layer.grayImg) throw new Error('缺少武器灰模 / Missing weapon gray layer');
      checkGameSheet(project.baseGray, layer.grayImg, layer.maskImg);
    }
    const { profileBaseGray: gray, profileMaskId: mask } = project;
    if ((gray || mask) && gray?.width !== mask?.width) throw new Error('侧视灰模和遮罩须成对同尺寸');
  } else {
    const sheets = Object.values(project.flatSheets);
    if (sheets.length) checkGameSheet(sheets[0], ...sheets, project.flatHelmetMask);
    else if (!project.flatProfile) throw new Error('缺少俯视底模 / Missing base sheet');
  }
  return { project, mode, code: codes.values().next().value, ignored };
}
