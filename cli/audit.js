#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { readPng } from './png-io.js';
import { auditSpriteImage, failedReport, summarizeReports, auditModReferences } from '../src/core/auditor.js';

const [target, ...options] = process.argv.slice(2);
if (!target || options.length % 2 || options.some((v, i) => i % 2 === 0 && !['--data', '--base'].includes(v))) {
  console.error('Usage: node cli/audit.js <Mod_or_Uniforms> [--data <Data>] [--base <base_Uniforms>]');
  process.exit(1);
}
function option(name) {
  const i = options.indexOf(name);
  return i < 0 ? null : options[i + 1];
}
function uniforms(dir) {
  const nested = path.join(dir, 'Images', 'Uniforms');
  return fs.existsSync(nested) || fs.existsSync(path.join(dir, 'mod.txt')) ? nested : dir;
}
function walk(dir, ext, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, ext, list);
    else if (entry.isFile() && file.toLowerCase().endsWith(ext)) list.push(file);
  }
  return list;
}

const root = uniforms(target);
const dataDir = option('--data') || (fs.existsSync(path.join(target, 'Data')) ? path.join(target, 'Data') : null);
const baseDir = option('--base') && uniforms(option('--base'));
const reports = walk(root, '.png').sort().map(file => {
  const name = path.relative(root, file);
  try {
    return auditSpriteImage(name, readPng(file));
  } catch (error) {
    return failedReport(name, error);
  }
});

const res = summarizeReports(reports);
const txt = dataDir ? walk(dataDir, '.txt').map(file => ({
  name: path.relative(dataDir, file), text: fs.readFileSync(file, 'utf8'),
})) : [];
const base = baseDir ? walk(baseDir, '.png').map(f => path.relative(baseDir, f)) : null;
const refs = auditModReferences(txt, reports.map(r => r.name), base);
for (const report of reports) {
  for (const issue of report.issues) console.log(`[${issue.level}] ${report.name}: ${issue.msg}`);
}
for (const group of res.duplicateGroups.slice(0, 20)) console.log('Duplicate:', group.join(' == '));
if (txt.length) {
  console.log(`${txt.length} TXT, ${refs.referencedUniforms} uniform codes, ${refs.fallback.length} base resources`);
  for (const issue of refs.issues) console.log(`[${issue.level}] ${issue.msg}`);
  console.log('Not referenced in this scan (folders / root files):', refs.orphanFolders.length, refs.orphanRoots.length);
}
const errors = res.errors + refs.issues.filter(i => i.level === 'error').length;
const warnings = res.warnings + refs.issues.filter(i => i.level === 'warn').length;
console.log(`Checked: ${res.total - res.failed} | Unreadable: ${res.failed} | Errors: ${errors} | Warnings: ${warnings} | Duplicate groups: ${res.duplicateGroups.length}`);
if (!res.total) console.error('No PNG files to check');
if (errors || !res.total) process.exitCode = 1;
