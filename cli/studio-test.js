// Regression tests use synthetic artwork only.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateCC0DemoTemplate } from '../src/core/demo-template.js';
import { groupUniforms, inspectGroup, labelEntry, selectLayers, extraName, planFiles } from '../src/core/library.js';
import { unitPaths, importTemplate } from '../src/core/project.js';
import { Stroke, replay } from '../src/core/paint.js';
import { redressFlat, redressMasked, ZONES } from '../src/core/redress.js';
import { readUnits } from '../src/core/recipe.js';
import { CAMO_PRESETS } from '../src/core/camo.js';
import { auditModReferences } from '../src/core/auditor.js';

const demo = generateCC0DemoTemplate(1);
const f = (code, name) => ({name,webkitRelativePath:`Mod/Images/Uniforms/uniform_${code}/${name}`});
const root = groupUniforms([
  f('one','uniform_game_one_WEAPON_NONE.png'),f('two','uniform_game_two_WEAPON_NONE.png'),
  f('one','uniform_profile_other.png'), {name:'map.png',webkitRelativePath:'Mod/Images/Maps/map.png'},
]);
assert.deepEqual(root.map(g=>g.entries.length),[2,1]);
assert.equal(groupUniforms([{name:'uniform_game_two_a_WEAPON_NONE.png'},{name:'uniform_profile_two_a_WEAPON_X.png'}]).length,1);
const big = Array.from({length:1745},(_,i)=>f('test'+(i%90),`WEAPON_${i}.png`));
assert.equal(groupUniforms(big).length,90);
assert.equal(await inspectGroup(root[0],()=>false),null);
const label = (name,w,h) => labelEntry({file:{name},name},'one',w,h);
const main = label('uniform_profile_one.png',1024,110);
const other = label('uniform_profile_other.png',1024,110);
const game = label('uniform_game_one_WEAPON_NONE.png',384,320);
const singles = [60,64,68].map(w=>label(`uniform_profile_one_WEAPON_X${w}.png`,w,110));
const vehicle = label('uniform_profile_one_inside_vehicle.png',448,110);
const old = label('old.png',1024,220);
assert.equal(old.role,'legacy');
assert.equal(label('old.png',384,768).role,'legacy');
assert.equal(other.role,'alternate');
const {layers,extras} = selectLayers([other,main,game,...singles,vehicle,old],main,'one');
assert.equal(layers.length,2);
assert.equal(extras.filter(e=>e.keep).length,4);
assert.equal(extras.find(e=>e.role==='alternate').keep,false);
const decode = f=>f.name==='uniform_profile.png' ? demo.profileFlat : demo.flatSheets.NONE;
const {project} = await importTemplate(layers,decode);
assert.equal(project.flatProfile,demo.profileFlat);
await assert.rejects(importTemplate([...layers,layers[1]],decode),/Duplicate/);
const state = {...project,mode:'flat',sourceCode:'one',syncedProfile:project.flatProfile,extras};
const plan = (profile = true)=>planFiles(state,'two',unitPaths('two'),profile,false);
assert.equal(plan().filter(r=>!r.skip).length,6);
assert.equal(plan(false).filter(r=>!r.skip).length,1);
assert.ok(plan().some(r=>r.name.endsWith('/uniform_profile_two_inside_vehicle.png')));
state.extras.push({...main,keep:true});
assert.ok(plan().some(r=>r.conflict));
assert.throws(()=>extraName('../file.png','one','two'));
assert.equal(extraName('uniform_profile_onex.png','one','two'),'uniform_profile_onex.png');

const plane = new Uint8Array(384*320), automatic = new Uint8Array(plane.length);
automatic.fill(1);
const brush = new Stroke(plane,automatic,384,0);
brush.fill(0,0,2);
const history = brush.changes();
assert.equal(history.length,4096);
assert.equal(plane[64],0);
replay(plane,history,false);
assert.ok(!plane.some(Boolean));
replay(plane,history,true);
new Stroke(plane,automatic,384,0,2).put(0,0,3);
assert.equal(plane[0],2);
const wand = new Stroke(plane,automatic,384,1);
const rgb = new Uint8Array(plane.length*4);
rgb[64*4] = 129;
wand.fill(0,0,4,rgb,20);
assert.equal(wand.changes().length,1);
for (const render of [
  cfg=>redressFlat({...cfg,targetImg:demo.flatSheets.NONE,isUnarmed:true}),
  cfg=>redressMasked({...cfg,baseGray:demo.baseGray,maskId:demo.maskId,weaponLayer:demo.weaponLayers.RIFLE}),
]) {
  const zoneMap = new Uint8Array(plane.length);
  const base = render({zoneMap});
  const i = zoneMap.indexOf(ZONES.indexOf('cloth'));
  assert.ok(i>=0);
  const edits = new Uint8Array(plane.length);
  edits[i] = ZONES.indexOf('patch');
  const corrected = render({zoneMap,edits,patch:'#ff0000'});
  assert.equal(zoneMap[i],ZONES.indexOf('cloth'));
  assert.notDeepEqual(corrected.data.slice(i*4,i*4+3),base.data.slice(i*4,i*4+3));
  assert.equal(corrected.data[i*4+3],base.data[i*4+3]);
  assert.deepEqual(render({}).data,base.data);
}

const field = readUnits(JSON.parse(readFileSync(new URL('../examples/field.ffrecipe',import.meta.url),'utf8')));
assert.equal(field.length,6);
assert.equal(new Set(field.map(u=>u.code)).size,6);
const units = Object.keys(CAMO_PRESETS).map(camo=>({code:camo,camo}));
assert.equal(readUnits({units}).length,15);
assert.equal(readUnits({code:'team',camo:'field_reed'})[0].seed,37);
for (const bad of [{code:'../private'}, {camo:'constructor'}, {camo:{colors:['#000000','oops']}}, {weapons:['__proto__']}])
  assert.throws(()=>readUnits({...units[0],...bad}));
const checkRifles = (...types)=>auditModReferences([{name:'test',text:'<uniform>x</uniform>'+
  types.map(t=>`<weapon><type>WEAPON_RIFLE${t}</type></weapon>`).join('')}],
  ['uniform_x/uniform_game_x_WEAPON_RIFLE_A.png'],[]);
assert.equal(checkRifles('_A').coveredRifles.length,1);
assert.ok(!checkRifles('_A').issues.some(i=>i.code==='MISSING_RIFLE'));
for (const args of [[],['_A','_B'],['_A','']])
  assert.ok(checkRifles(...args).issues.some(i=>i.code==='MISSING_RIFLE'));
console.log('Studio library, export plan, per-sheet edits, recipes and rifle coverage: OK');

import { demoFiles } from '../src/core/original-demo.js';
import { buildZip } from '../src/core/zip.js';
import { readUniformEntriesFromZip } from '../src/core/zip-read.js';
import { encodePngBuffer } from './png-io.js';

const sample = {code:'sample',credit:'Studio',terms:'CC0',weapons:['NONE','RIFLE'],profile:true};
assert.deepEqual(demoFiles(sample),['uniform_game_sample_WEAPON_NONE.png',
  'uniform_game_sample_WEAPON_RIFLE.png','uniform_profile_sample.png']);
for (const invalid of [{terms:''},{credit:''},{code:'../x'},{weapons:['RIFLE']},{weapons:['NONE','NONE']}])
  assert.throws(()=>demoFiles({...sample,...invalid}));

// Verify lazy ZIP / APK reader + library integration
const fakePng = encodePngBuffer(demo.flatSheets.NONE);
const fakeZip = buildZip([
  { name: 'assets/Images/Uniforms/uniform_ztest/uniform_game_ztest_WEAPON_NONE.png', data: fakePng },
  { name: 'assets/Images/Game/other.png', data: fakePng },
]);
const zipEntries = await readUniformEntriesFromZip(new Blob([fakeZip]));
assert.equal(zipEntries.length, 1);
const zGroups = groupUniforms(zipEntries);
assert.equal(zGroups.length, 1);
assert.equal(zGroups[0].code, 'ztest');
const zItems = await inspectGroup(zGroups[0]);
assert.equal(zItems[0].role, 'game');
assert.equal(zItems[0].width, 384);
assert.equal(zItems[0].height, 320);
console.log('Lazy ZIP/APK reader integration: OK');
