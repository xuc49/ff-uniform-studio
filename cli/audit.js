#!/usr/bin/env node
// Audit any Uniforms folder (or single uniform_<code> folder) for technical, naming, and quality defects
import fs from 'node:fs';
import path from 'node:path';
import { readPng } from './png-io.js';
import { auditBatch } from '../src/core/auditor.js';

const targetDir = process.argv[2];
if (!targetDir) {
  console.log('Usage: node cli/audit.js <uniforms_directory>');
  process.exit(1);
}

function walk(dir, list = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, list);
    else if (ent.name.toLowerCase().endsWith('.png')) list.push(p);
  }
  return list;
}

const files = walk(path.resolve(targetDir)).sort();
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
