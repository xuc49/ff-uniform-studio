import { unitPaths } from '../core/project.js';
import { planFiles } from '../core/library.js';

const $ = id => document.getElementById(id);

export function outputPlan(state) {
  const code = ($('unitCode').value || 'custom').trim();
  const layout = $('layout').value;
  const paths = unitPaths(code,layout);
  const rows = planFiles(state, code, paths, $('chkSyncProfile').checked, $('chkEmitXml').checked);
  return { code, layout, rows };
}

export function review(state, changed) {
  const list = $('packageList');
  list.replaceChildren();
  const en = state.lang === 'en';
  $('extraNotice').textContent = '';
  try {
    const { rows,code } = outputPlan(state);
    const extras = rows.filter(r=>r.extra && !r.skip);
    const renamed = state.sourceCode && state.sourceCode !== code;
    const warnings = [];
    if (state.sourceCode) warnings.push(renamed
      ? (en ? 'New code. Update squad references manually.' : '新代号，请同步核对编制引用。')
      : (en ? 'Same code. Back up before merging.' : '沿用代号，合并前请备份同名文件。'));
    if (state.extras.length) warnings.push(en ? `Unchanged extras: ${extras.length}/${state.extras.length}`
      : `附图原样带出 ${extras.length}/${state.extras.length}，不参与换色。`);
    if (rows.some(r=>r.conflict)) warnings.push('重名，请取消冲突项 / Duplicate output');
    $('extraNotice').textContent = warnings.join(' ');
    $('packageCount').textContent = rows.filter(r=>!r.skip && !r.xml).length + ' PNG';
    for (const { name, extra, skip, conflict, disabled, xml } of rows) {
      const line = document.createElement(extra ? 'label' : 'div');
      if (extra) {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = !skip;
        box.disabled = disabled;
        box.onchange = () => { extra.keep = box.checked; changed(); };
        line.append(box);
      }
      const label = conflict ? '冲突 / Conflict' : skip ? '排除 / Skip' : xml ? '编制草稿 / Draft' :
        extra ? '原样 / Copy' : !state.sourceCode ? '新增 / New' : renamed ? '改名换色 / Rename' : '换色 / Edit';
      const from = extra && !name.endsWith('/'+extra.name) ? extra.name + ' → ' : '';
      line.append(` ${label} · ${from}${name}`);
      list.append(line);
    }
  } catch (err) { $('packageCount').textContent = err.message; }
}
