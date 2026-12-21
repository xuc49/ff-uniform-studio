import { checkCode } from './project.js';

// Enable only with an approved file list and a public attribution notice.
export const originalDemo = null;

export function demoFiles({ code, weapons, profile, credit, terms }) {
  checkCode(code);
  if (![credit,terms].every(t => typeof t === 'string' && t.trim()))
    throw Error('Missing demo attribution or terms');
  if (!Array.isArray(weapons) || !weapons.includes('NONE') ||
      new Set(weapons).size !== weapons.length ||
      weapons.some(w => typeof w !== 'string' || !/^[A-Z0-9_]+$/.test(w)))
    throw Error('Invalid demo weapon list');
  const files = weapons.map(w => 'uniform_game_' + code + '_WEAPON_' + w + '.png');
  if (profile) files.push('uniform_profile_' + code + '.png');
  return files;
}
