import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

execFileSync(process.execPath, ['node_modules/typescript/bin/tsc'], { stdio: 'inherit' });
mkdirSync('dist/app', { recursive: true });
cpSync('public', 'dist', { recursive: true });
const pagesBase = process.env.PAGES_BASE;
if (pagesBase) {
  const html = readFileSync('dist/index.html', 'utf8')
    .replaceAll(/(href|src)="\//g, '$1="' + pagesBase + '/')
    .replace('<!-- REPORT_META -->', '<meta name="static-preview" content="true">')
    .replace('<main id="main">', '<main id="main"><p class="preview-note">Calculator preview. AI intake, public report links and email require the server deployment.</p>');
  writeFileSync('dist/index.html', html);
}
for (const module of ['app', 'catalog', 'engine', 'schema', 'view']) {
  cpSync('build/' + module + '.js', 'dist/app/' + module + '.js');
}
