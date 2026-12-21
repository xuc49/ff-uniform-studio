#!/usr/bin/env node
// Audit any Uniforms folder (and optionally cross-check against a Data/ directory!)
import fs from 'node:fs';
import path from 'node:path';
import { readPng } from './png-io.js';
import { auditBatch, auditModReferences } from '../src/core/auditor.js';

const args = process.argv.slice(2);
const targetDir = args[0];
const dataFlagIdx = args.indexOf('--data');
const dataDir = dataFlagIdx >= 0 ? args[dataFlagIdx + 1] : null;

if (!targetDir) {
  console.log('Usage: node cli/audit.js <uniforms_directory> [--data <Data_directory>]');
  process.exit(1);
}

function walk(dir, ext, list = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, ext, list);
    else if (ent.name.toLowerCase().endsWith(ext)) list.push(p);
  }
  return list;
}

const files = walk(path.resolve(targetDir), '.png').sort();
const entries = [];
for (const f of files) {
  const rel = path.relative(targetDir, f);
  try {
    entries.push({ name: rel, img: readPng(f) });
  } catch (e) {
    console.log(`[ERROR] ${rel}: failed to decode PNG (${e.message})`);
  }
}

const res = auditBatch(entries);
console.log(`Audited ${res.total} PNGs in ${targetDir}`);
console.log(`Errors: ${res.errors} | Warnings: ${res.warnings} | Duplicate groups: ${res.duplicateGroups.length}`);

for (const r of res.reports) {
  if (r.issues.length) {
    console.log(`\n${r.name} (${r.width}x${r.height}, ${r.kind}, cells=${r.populatedCells}/${r.totalCells}):`);
    for (const iss of r.issues) console.log(`  [${iss.level.toUpperCase()}] ${iss.msg}`);
  }
}
if (res.duplicateGroups.length) {
  console.log('\nExact duplicate groups:');
  for (const g of res.duplicateGroups.slice(0, 20)) console.log('  =', g.join(' == '));
}

if (dataDir) {
  const txtFiles = walk(path.resolve(dataDir), '.txt').sort();
  const txtEntries = txtFiles.map((f) => ({
    name: path.relative(dataDir, f),
    text: fs.readFileSync(f, 'utf8'),
  }));
  const refRes = auditModReferences(txtEntries, entries.map((e) => e.name));
  console.log(`\n=== Cross-Reference Audit (${refRes.txtCount} TXT files, ${refRes.referencedUniforms} referenced <uniform>) ===`);
  for (const iss of refRes.issues) console.log(`  [${iss.level.toUpperCase()}] ${iss.msg}`);
  if (refRes.orphanFolders.length) console.log(`  Orphan uniform folders (${refRes.orphanFolders.length}):`, refRes.orphanFolders.slice(0, 20).join(', '));
  if (refRes.orphanRoots.length) console.log(`  Orphan root PNGs (${refRes.orphanRoots.length}):`, refRes.orphanRoots.slice(0, 20).join(', '));
}
