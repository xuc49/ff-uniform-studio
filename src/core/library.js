import { detectSpriteKind } from './auditor.js';

// Group by physical directory before trusting individual names. A folder may
// contain a second profile whose name belongs to a different uniform.
export function groupUniforms(files) {
  const groups = new Map();
  const paths = files.map(file => file.webkitRelativePath || file.name);
  const scoped = paths.some(p => /(^|\/)Uniforms\//i.test(p));
  for (const [i, file] of files.entries()) {
    const path = paths[i];
    if (!/\.png$/i.test(file.name) || (scoped && !/(^|\/)Uniforms\//i.test(path))) continue;
    const dir = path.substring(0, path.lastIndexOf('/'));
    const folder = dir.split('/').pop();
    const folderCode = folder.match(/^uniform_(.+)$/i)?.[1];
    const match = file.name.match(/^uniform_(?:game|profile)_(.+?)(?:_WEAPON_.+|_inside_vehicle)?\.png$/i);
    const code = folderCode || match?.[1] || (folder || 'custom_inf');
    const id = dir + '/' + code;
    if (!groups.has(id)) groups.set(id, { code, dir, entries: [] });
    groups.get(id).entries.push({ file, name: file.name });
  }
  return [...groups.values()].sort((a,b) => Number(!/uniform_/i.test(a.dir)) - Number(!/uniform_/i.test(b.dir)) || a.code.localeCompare(b.code));
}

export function labelEntry(entry, code, width, height) {
  const { name } = entry;
  const kind = detectSpriteKind(width, height).kind;
  const same = name.toLowerCase() === `uniform_profile_${code}.png`.toLowerCase();
  let role = 'other';
  if (kind === 'ranks') role = 'ranks';
  else if (kind === 'game_legacy' || kind === 'profile_legacy') role = 'legacy';
  else if (kind === 'profile_inside_vehicle') role = 'vehicle';
  else if (kind === 'profile_single') role = 'single';
  else if (kind === 'profile_new') role = same || /^uniform_profile\.png$/i.test(name) ? 'main' : 'alternate';
  else if (kind === 'game_new' && /^(uniform_game_.+_)?WEAPON_[a-z0-9_]+\.png$/i.test(name)) role = 'game';
  else if (kind === 'game_new' && /^helmet_mask\.png$/i.test(name)) role = 'helmet';
  return { ...entry, width, height, role };
}

export async function inspectGroup(group, alive = () => true) {
  if (group.items) return group.items;
  const items = [];
  for (const e of group.entries) {
    if (!alive()) return null;
    try {
      if (typeof e.file.toFile === 'function') {
        e.file = await e.file.toFile();
        if (!alive()) return null;
      }
      const h = new DataView(await e.file.slice(0, 24).arrayBuffer());
      if (h.getUint32(0) !== 0x89504e47 || h.getUint32(12) !== 0x49484452) throw Error();
      items.push(labelEntry(e, group.code, h.getUint32(16), h.getUint32(20)));
    } catch {
      items.push({ ...e, role: 'unreadable' });
    }
  }
  group.items = items;
  return items;
}

export function selectLayers(items, main, code) {
  const layers = [], extras = [];
  for (const item of items) {
    if (item.role === 'game' || item.role === 'helmet' || item === main) {
      // Normalize only the in-memory role, keep source files untouched.
      const name = item === main ? 'uniform_profile.png'
        : item.role === 'game' ? item.name.replace(/^uniform_game_.+?_WEAPON_/i, 'WEAPON_') : item.name;
      layers.push({ name, file: item.file });
    } else {
      const keep = ['vehicle', 'single'].includes(item.role) &&
        item.name.toLowerCase().startsWith('uniform_profile_' + code.toLowerCase() + '_');
      extras.push({ ...item, keep });
    }
  }
  return { layers, extras };
}

export function extraName(name, source, target) {
  if (!name || /[\\/\x00-\x1f]/.test(name) || !/\.png$/i.test(name)) throw Error('Invalid PNG filename');
  for (const prefix of ['uniform_profile_', 'uniform_game_']) {
    const stem = prefix + source;
    if (source && name.toLowerCase().startsWith(stem.toLowerCase()) && ['_', '.'].includes(name[stem.length]))
      return prefix + target + name.slice(stem.length);
  }
  return name;
}

// The preview and ZIP must make the same decisions, including skipped files.
export function planFiles(state, code, paths, profile, squad) {
  const weapons = state.mode === 'flat' ? Object.keys(state.flatSheets)
    : state.baseGray && state.maskId ? ['NONE', ...Object.keys(state.weaponLayers)
      .filter(k => k !== 'NONE' && state.weaponLayers[k].grayImg)] : [];
  const rows = weapons.map(wt => ({ wt, name: `${paths.dir}/uniform_game_${code}_WEAPON_${wt}.png` }));
  if (profile && (state.syncedProfile || (state.packedProfile && Object.keys(state.profileSlots).length)))
    rows.push({ profile: true, name: `${paths.dir}/uniform_profile_${code}.png` });
  if (squad && paths.squad && weapons.length) rows.push({ xml: true, name: paths.squad });
  const seen = new Set(rows.map(row => row.name.toLowerCase()));
  for (const extra of state.extras) {
    const side = ['main','alternate','vehicle','single'].includes(extra.role) || /^uniform_profile/i.test(extra.name);
    const disabled = extra.role === 'unreadable' || (!profile && side);
    const skip = disabled || !extra.keep;
    const name = paths.dir + '/' + extraName(extra.name, state.sourceCode, code);
    const conflict = !skip && seen.has(name.toLowerCase());
    if (!skip) seen.add(name.toLowerCase());
    rows.push({ extra, name, skip, conflict, disabled });
  }
  return rows;
}
