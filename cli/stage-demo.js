// Stage only named assets, never the surrounding source directory.
import { mkdirSync, copyFileSync } from 'node:fs';
import { originalDemo, demoFiles } from '../src/core/original-demo.js';
import { importTemplate } from '../src/core/project.js';
import { readPng } from './png-io.js';

if (originalDemo) {
  const names = demoFiles(originalDemo);
  const result = await importTemplate(names.map(name => ({ name })), f => readPng('original/' + f.name));
  if (result.code !== originalDemo.code || !result.project.flatSheets.NONE || result.ignored.length)
    throw Error('Unexpected demo contents');
  mkdirSync('_site/original', { recursive: true });
  for (const name of names) copyFileSync('original/' + name, '_site/original/' + name);
}
