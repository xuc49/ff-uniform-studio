import { CAMO_PRESETS, SKIN_PRESETS } from './camo.js';
import { WEAPON_STYLES } from './redress.js';
import { checkCode } from './project.js';

function check(ok) {
  if (!ok) throw Error('配方格式或参数错误 / Invalid recipe');
}
function color(value) {
  check(typeof value === 'string' && /^#[\da-f]{6}$/i.test(value));
  return value;
}
function range(value, min, max) {
  check(Number.isFinite(value) && value >= min && value <= max);
  return value;
}
function entry(value, allowed) {
  check(allowed.includes(value));
  return value;
}

// Whitelist data only. Never fetch templateDir or texture paths from a manifest.
export function readUnits(json) {
  const units = json?.units ?? [json];
  check(Array.isArray(units) && units.length && units.length <= 1000);
  return units.map(u => {
    check(u && typeof u === 'object' && (!u.format || u.format === 'ff-recipe-1'));
    const preset = typeof u.camo === 'string' ? entry(u.camo,Object.keys(CAMO_PRESETS)) : '';
    const c = preset ? CAMO_PRESETS[preset] : u.camo;
    check(c && Array.isArray(c.colors) && c.colors.length >= 2 && c.colors.length <= 5);
    const colors = c.colors.map(color);
    const weights = c.weights;
    if (weights != null) {
      check(Array.isArray(weights) && weights.length === colors.length && weights.some(n=>n>0));
      weights.forEach(w => range(w,0,1000000));
    }
    const seed = u.camoSeed ?? c.seed ?? 101;
    check(Number.isInteger(seed));
    const weapons = u.weapons ?? [];
    check(Array.isArray(weapons));
    const corrections = u.requires?.corrections ?? [];
    check(Array.isArray(corrections) && corrections.every(k=>typeof k === 'string' && /^(masked|flat)\/[A-Z0-9_]+$/.test(k)));
    return {
      code: checkCode(u.code), preset, mode: entry(u.mode ?? json.defaultMode ?? 'masked',['flat','masked']),
      pattern: entry(u.camoPattern ?? c.pattern ?? 'dapple',['solid','dapple','stripe','digital']),
      scale: range(u.camoScale ?? c.scale ?? 2.2,1,5),
      seed: range(seed,-2147483648,2147483647), colors, weights,
      helmetBoost: range(u.helmetBoost ?? c.helmetBoost ?? 1.06,.75,1.35),
      helmetColor: (u.helmetColor ?? c.helmetColor) ? color(u.helmetColor ?? c.helmetColor) : null,
      pantsColor: (u.pantsColor ?? c.pantsColor) ? color(u.pantsColor ?? c.pantsColor) : null,
      skin: color(SKIN_PRESETS[u.skin] || u.skin || c.skin || '#a87452'),
      webbing: color(u.webbing ?? c.webbing ?? '#6e6040'),
      boots: color(u.boots ?? c.boots ?? '#242528'), patch: color(u.patch ?? '#cc3333'),
      flatContrast: range(u.flatContrast ?? .72,.4,1.05),
      texture: Boolean(u.requires?.texture || u.camoTexture),
      textureScale: range(u.camoTextureScale ?? 1,.25,3),
      template: u.requires?.template ? checkCode(u.requires.template) : '',
      headgear: entry(u.headgear ?? (u.headgearGray ? 'custom' : 'none'),['none','beret','boonie','conical','custom']),
      keep: u.keepProfileWeapons !== false, corrections,
      weapons: weapons.map(w=>{
        const name = typeof w === 'string' ? w : w.name;
        check(typeof name === 'string' && /^[A-Z0-9_]+$/.test(name));
        const style = w.style == null ? null : entry(w.style,Object.keys(WEAPON_STYLES));
        return { name, style, metal: w.metal && color(w.metal), furniture: w.furniture && color(w.furniture) };
      }),
    };
  });
}
