import { groupUniforms, inspectGroup, selectLayers } from '../core/library.js';
import { readUniformEntriesFromZip } from '../core/zip-read.js';
import { fileToRgba, blitRgbaToCanvas } from './canvas-io.js';

const $ = id => document.getElementById(id);
const labels = {
  ranks: '军衔', game: '俯视', main: '主条', alternate: '备选条', vehicle: '车内', single: '单格',
  other: '其他', unreadable: '无法读取', legacy: '旧版', helmet: '头盔遮罩',
};

export function bindLibrary(openProject, cancelPending, notify) {
  const list = $('libCards');
  let groups = [], page = 0, version = 0;
  const perPage = 8;
  async function render() {
    const id = ++version;
    const query = $('libQuery').value.trim().toLowerCase();
    const matches = groups.filter(g => (g.dir + '/' + g.code).toLowerCase().includes(query));
    const max = Math.max(1, Math.ceil(matches.length / perPage));
    page = Math.min(page, max - 1);
    $('libPrev').disabled = page === 0;
    $('libNext').disabled = page + 1 >= max;
    $('libCount').textContent = `${matches.length} 组 · ${page+1} / ${max}`;
    list.replaceChildren();
    for (const group of matches.slice(page * perPage, (page + 1) * perPage)) {
      const items = await inspectGroup(group, () => id === version);
      if (id !== version || !items) return;
      const card = document.createElement('article');
      card.innerHTML = '<canvas width="100" height="100"></canvas><div><strong></strong><p></p><select aria-label="选择主侧视条"></select><button class="btn btn-sm btn-primary">载入 / Load</button><details><summary>文件 / Files</summary></details></div>';
      const find = q => card.querySelector(q);
      const summary = {};
      for (const item of items) {
        summary[item.role] = (summary[item.role] || 0) + 1;
        const text = document.createElement('div');
        text.textContent = [labels[item.role], item.width ? `${item.width}×${item.height}` : '', item.name].join(' ');
        find('details').append(text);
      }
      find('strong').textContent = group.code;
      find('strong').title = group.dir;
      if (group.dir && matches.some(g=>g !== group && g.code === group.code))
        find('strong').textContent += ' · ' + group.dir;
      const stats = Object.entries(summary).map(([k,v]) => labels[k] + ' ' + v);
      const none = items.find(f => f.role === 'game' && /WEAPON_NONE\.png$/i.test(f.name));
      const specific = items.filter(f=>f.role==='game' && /WEAPON_RIFLE_/i.test(f.name)).length;
      if (none) stats.push('含空手表');
      if (specific) stats.push('步枪专图 '+specific);
      if (items.some(f=>f.role==='single' && f.width===60)) stats.push('60 px 单格请复核');
      if (!none && summary.game) stats.push('缺空手图，无法差分');
      find('p').textContent = stats.join(' · ');
      const choice = find('select');
      const profiles = items.filter(e => ['main', 'alternate'].includes(e.role))
        .sort((a,b) => Number(b.role === 'main') - Number(a.role === 'main'));
      for (const entry of profiles) {
        const opt = document.createElement('option');
        opt.textContent = entry.name;
        choice.append(opt);
      }
      choice.hidden = profiles.length < 2;
      const button = find('button');
      if (!summary.game && !profiles.length) {
        button.disabled = true;
        button.textContent = '仅预览 / View only';
      }
      button.onclick = async () => {
        button.disabled = true;
        const { layers, extras } = selectLayers(items, profiles[choice.selectedIndex], group.code);
        try {
          if (await openProject(layers, group.code, extras)) {
            $('library').open = false;
            $('tplStatus').scrollIntoView?.({block:'nearest'});
          }
        } catch (err) { notify(err.message); }
        finally { button.disabled = false; }
      };
      list.append(card);
      const thumb = profiles[0] || none || items.find(e => e.role === 'game' || e.role === 'legacy');
      if (!thumb || thumb.width * thumb.height > 5000000) continue;
      try {
        const img = await fileToRgba(thumb.file);
        if (id !== version) return;
        const side = img.width % 1024 === 0 && img.height % 110 === 0;
        const cell = img.width / (side ? 16 : 6);
        const height = side ? 110 * cell / 64 : cell;
        blitRgbaToCanvas(img, find('canvas'), 'grass', side ? 2 * cell : 0, side ? 0 : 2 * cell, cell, height, 1);
      } catch { find('p').textContent += ' · 预览失败'; }
    }
  }
  function choose(files) {
    if (!files.length) return;
    cancelPending();
    groups = groupUniforms(files);
    page = 0;
    $('libQuery').value = '';
    $('library').open = true;
    render();
  }
  for (const key of ['inUniformDir','libFiles']) {
    $(key).onchange = e => { choose([...e.target.files]); e.target.value = ''; };
  }
  const apkInput = $('libApk');
  if (apkInput) {
    apkInput.onchange = async e => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      $('libCount').textContent = '正在索引 APK / ZIP…';
      try {
        const entries = await readUniformEntriesFromZip(file);
        choose(entries);
        notify(`已从 ${file.name} 索引 ${groups.length} 组制服（按页按需读取）`);
      } catch (err) {
        $('libCount').textContent = '';
        notify(err.message || '读取 APK / ZIP 失败');
      }
    };
  }
  $('libQuery').oninput = () => { page = 0; render(); };
  $('libPrev').onclick = () => { page--; render(); };
  $('libNext').onclick = () => { page++; render(); };
  $('libCancel').onclick = () => {
    version++;
    cancelPending();
    groups = [];
    list.replaceChildren();
    $('libCount').textContent = '';
    $('library').open = false;
  };
}
