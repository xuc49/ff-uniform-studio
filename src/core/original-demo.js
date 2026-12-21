import { checkCode } from './project.js';

// Enabled with author-approved Firefight base infantry sprite set.
export const originalDemo = {
  code: 'american',
  weapons: ['NONE', 'RIFLE', 'LMG', 'SMG', 'RPG', 'PISTOL'],
  profile: true,
  credit: 'Firefight 原版步兵底模 (uniform_american)',
  terms: '经授权用于 FF-Uniform-Studio 公开演示与换装',
};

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
