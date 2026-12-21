// Release checks use only generated images in a fresh temporary directory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditModReferences, detectSpriteKind, failedReport, summarizeReports } from '../src/core/auditor.js';
import { importTemplate, unitPaths } from '../src/core/project.js';
import { redressFlat, redressMasked } from '../src/core/redress.js';
import { splitProfileStrip } from '../src/core/profile-packer.js';
import { generateSquadXml } from '../src/core/squad-xml.js';
import { readPng } from './png-io.js';

const legacy = { width: 384, height: 768 };
assert.throws(() => redressFlat({ targetImg: legacy }), /6×5/);
assert.throws(() => redressMasked({ baseGray: legacy, maskId: legacy }), /6×5/);
assert.throws(() => splitProfileStrip({ width: 1024, height: 220 }), /16-slot/);
assert.equal(detectSpriteKind(60, 110).kind, 'profile_single');
assert.throws(() => unitPaths('../outside'));
assert.equal(unitPaths('demo', 'assets').squad, null);
assert.throws(() => generateSquadXml({ weapons: ['NONE'] }), /No weapon/);
assert.equal(generateSquadXml({ code: 'demo' }).match(/<uniform>/g).length, 1);
const bad = summarizeReports([failedReport('one'), failedReport('two')]);
assert.equal(bad.errors, 2);
assert.equal(bad.duplicateGroups.length, 0);

const txt = [{ name: 'demo.txt', text: '// <uniform>skip</uniform>\n<comment><uniform>ignore</uniform></comment><uniform>demo</uniform>' }];
const base = ['uniform_demo/uniform_profile_demo.png', 'uniform_demo/uniform_game_demo_WEAPON_RIFLE.png'];
const local = ['Mod/Images/Uniforms/uniform_demo/uniform_game_demo_WEAPON_NONE.png'];
const merged = auditModReferences(txt, local, base);
assert.deepEqual(merged.issues, []);
assert.deepEqual(merged.fallback, base);
assert.equal(auditModReferences(txt, []).issues[0].level, 'warn');
assert.equal(auditModReferences(txt, [], []).issues[0].level, 'error');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-studio-'));
function run(script, ...args) {
  const bin = fileURLToPath(new URL(script, import.meta.url));
  return spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: temp });
}
function success(result) {
  assert.equal(result.status, 0, result.stderr + result.stdout);
}

try {
  success(run('gen-demo.js', '1', 'template'));
  const build = options => {
    fs.writeFileSync(path.join(temp, 'units.json'), JSON.stringify({
      templateDir: 'template/masked', units: [{ code: 'demo' }], emitSquadXml: true, ...options,
    }));
    return run('build.js', 'units.json', options.layout || 'mod');
  };
  success(build({}));
  success(run('audit.js', 'mod'));
  const dir = path.join(temp, 'mod/Images/Uniforms/uniform_demo');
  assert.ok(fs.existsSync(path.join(temp, 'mod/Data/Infantry/demo-Infantry Section.txt')));
  const files = fs.readdirSync(dir).map(name => ({ name }));
  const decode = f => readPng(path.join(dir, f.name));
  const first = await importTemplate([...files, { name: 'uniform_profile_demo_WEAPON_SMG.png' }], decode);
  assert.equal(first.ignored.length, 1);
  assert.equal(first.project.flatProfile.width, 1024);
  const single = files.find(f => f.name.endsWith('_NONE.png'));
  const second = await importTemplate([single], decode);
  assert.equal(second.project.flatProfile, undefined);
  assert.deepEqual(Object.keys(second.project.flatSheets), ['NONE']);
  await assert.rejects(importTemplate([single, single], decode), /Duplicate/);
  await assert.rejects(importTemplate([single, { name: 'uniform_game_other_WEAPON_SMG.png' }], () => decode(single)), /one uniform/);
  success(build({ layout: 'assets' }));
  assert.ok(fs.existsSync(path.join(temp, 'assets/uniform_demo/uniform_profile_demo.png')));
  assert.ok(!fs.existsSync(path.join(temp, 'assets/Data')));
  fs.writeFileSync(path.join(dir, 'broken.png'), 'invalid');
  const failed = run('audit.js', 'mod');
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /Unreadable: 1 .*Errors: 1/);
  assert.equal(run('audit.js', 'mod/Data').status, 1);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log('Project isolation, dimensions, overlay paths, base lookup and audit failures: OK');
