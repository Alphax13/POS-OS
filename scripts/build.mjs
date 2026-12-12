import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function build(output = path.join(root, 'dist')) {
  await mkdir(path.join(output, 'assets'), { recursive: true });
  let html = await readFile(path.join(root, 'Index.html'), 'utf8');
  const modules = ['Styles', 'Transport', 'Scanner', 'App'];
  for (const name of modules) {
    const source = await readFile(path.join(root, name + '.html'), 'utf8');
    const css = name === 'Styles', extension = css ? 'css' : 'js';
    const content = source.replace(css ? /^\s*<style>\s*/ : /^\s*<script>\s*/, '').replace(css ? /\s*<\/style>\s*$/ : /\s*<\/script>\s*$/, '');
    if (/<\/?(?:script|style)>/.test(content)) throw Error(`Unexpected wrapper in ${name}.html`);
    const asset = `/assets/${name.toLowerCase()}.${extension}`;
    await writeFile(path.join(output, asset.slice(1)), content, 'utf8');
    html = html.replace(`<?!= include_('${name}'); ?>`, css ? `<link rel="stylesheet" href="${asset}">` : `<script src="${asset}"></script>`);
  }
  html = html.replace('<base target="_top">', '');
  if (/<\?[!=]/.test(html)) throw Error('Unresolved Apps Script template in static output');
  // HtmlService adds these tags dynamically; the standalone Vercel page needs its own.
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#047857"><title>SMART SHOP POS V1.2</title>');
  await writeFile(path.join(output, 'index.html'), html, 'utf8');
  return output;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build();
  console.log('Built Vercel frontend: dist/ (server secrets and Apps Script sources excluded)');
}
