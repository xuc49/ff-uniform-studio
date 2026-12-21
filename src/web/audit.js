import { auditSpriteImage, failedReport, summarizeReports, auditModReferences } from '../core/auditor.js';
import { fileToRgba } from './canvas-io.js';

const $ = id => document.getElementById(id);
const relative = f => f.webkitRelativePath || f.name;
const inUniforms = p => /(^|\/)Uniforms\//i.test(p);

export function bindAudit() {
  let generation = 0;
  let base = null;
  const summary = $('auditSummary');
  const cancel = $('cancelAudit');
  const refs = $('auditRefWrap');
  const table = $('auditTableWrap');

  function stop() {
    generation++;
    cancel.hidden = true;
    summary.textContent = '已取消 / Cancelled';
  }
  cancel.addEventListener('click', stop);
  $('inBaseDir').addEventListener('change', e => {
    if (!e.target.files.length) return;
    const names = [...e.target.files].map(relative).filter(p => /\.png$/i.test(p));
    base = names.filter(inUniforms);
    if (!base.length) base = null;
    $('baseStatus').textContent = base ? `基础目录 / Base: ${base.length} PNG` : '请选择 Uniforms 目录 / Select Uniforms';
    e.target.value = '';
  });
  $('clearBase').addEventListener('click', () => {
    base = null;
    $('baseStatus').textContent = '';
  });

  async function runAuditFiles(files) {
    if (!files.length) return;
    const id = ++generation;
    const basePaths = base;
    refs.replaceChildren();
    table.replaceChildren();
    cancel.hidden = false;
    const reports = [];
    const txt = [];
    const structured = files.some(f => inUniforms(relative(f)) || /^[^/]+\/(?:Images\/|mod\.txt$)/i.test(relative(f)));
    const selected = files.filter(f => /\.txt$/i.test(f.name) ||
      (/\.png$/i.test(f.name) && (!structured || inUniforms(relative(f)))));
    const skipped = files.length - selected.length;
    for (const [i, f] of selected.entries()) {
      if (generation !== id) return;
      if (i % 10 === 0) {
        summary.textContent = `检查中 / Checking ${i} / ${selected.length}`;
        await new Promise(resolve => setTimeout(resolve, 0));
        if (generation !== id) return;
      }
      const name = relative(f);
      try {
        if (/\.png$/i.test(f.name)) reports.push(auditSpriteImage(name, await fileToRgba(f)));
        else txt.push({ name, text: await f.text() });
      } catch (err) {
        reports.push(failedReport(name, err));
      }
    }
    if (generation !== id) return;
    cancel.hidden = true;
    const result = summarizeReports(reports);
    const pngs = selected.filter(f => /\.png$/i.test(f.name)).map(relative);
    const ref = auditModReferences(txt, pngs, basePaths);
    const errors = result.errors + ref.issues.filter(i => i.level === 'error').length;
    const warnings = result.warnings + ref.issues.filter(i => i.level === 'warn').length;
    const valid = result.total - result.failed;
    summary.textContent = [
      valid ? `PNG ${valid}` : '没有可检查的图片 / No readable PNGs',
      `TXT ${txt.length}`, `无法读取 / Failed ${result.failed}`, `已跳过 / Skipped ${skipped}`,
      `错误 / Errors ${errors}`, `警告 / Warnings ${warnings}`, `重复组 / Duplicates ${result.duplicateGroups.length}`,
    ].join(' · ');
    if (txt.length) {
      const info = document.createElement('div');
      info.className = 'ref-box';
      info.textContent = `制服代号 / Codes ${ref.referencedUniforms} · 基础资源 / Base ${ref.fallback.length}`;
      const unused = [...ref.orphanFolders, ...ref.orphanRoots];
      if (unused.length) info.append(` · 本次未找到引用 / Unmatched (${unused.length}): ${unused.slice(0, 12).join(', ')}`);
      for (const issue of ref.issues) {
        const row = document.createElement('div');
        row.textContent = `[${issue.level}] ${issue.msg}`;
        info.append(row);
      }
      if (ref.coveredRifles.length) {
        const note = document.createElement('p');
        note.textContent = '已有型号专图 / Specific sheets · ' + ref.coveredRifles.map(r=>r.code+'/'+r.type).join(', ');
        info.append(note);
      }
      refs.append(info);
    }
    if (!reports.length) return;
    const grid = document.createElement('table');
    grid.className = 'audit-table';
    grid.innerHTML = '<thead><tr><th>文件 / File</th><th>尺寸</th><th>类型</th><th>有效格</th><th>白边px</th><th>诊断 / Result</th></tr></thead>';
    const body = grid.createTBody();
    for (const r of reports) {
      const row = body.insertRow();
      const values = [r.name, r.width ? `${r.width}×${r.height}` : '—', r.kind,
        r.totalCells ? `${r.populatedCells}/${r.totalCells}` : '—', r.whiteFringePx ?? '—',
        r.issues.map(i => `[${i.level}] ${i.msg}`).join(' · ') || '✓ OK'];
      for (const value of values) row.insertCell().textContent = value;
      row.lastChild.style.color = r.issues.some(i => i.level === 'error') ? '#ff8b8b' : r.issues.length ? '#ffd479' : '#6ee7a0';
    }
    table.append(grid);
  }
  for (const id of ['inAuditFiles', 'inAuditDir']) {
    $(id).addEventListener('change', e => {
      const files = [...e.target.files];
      e.target.value = '';
      runAuditFiles(files).catch(err => {
        cancel.hidden = true;
        summary.textContent = err.message;
      });
    });
  }
}
