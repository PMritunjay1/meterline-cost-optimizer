import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build, transform } from 'esbuild';
import { audit } from '../src/engine.ts';
import { sample } from '../src/sample.ts';
import { money } from '../src/view.ts';

execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { stdio: 'inherit' });
const [app, stylesheet] = await Promise.all([
  build({ entryPoints: ['src/app.ts'], bundle: true, minify: true, target: 'es2022', format: 'esm', write: false }),
  transform(readFileSync('public/style.css', 'utf8'), { loader: 'css', minify: true }),
]);

const overview = audit(sample);
const percent = Math.round(100 * overview.savings / overview.current);
let html = readFileSync('public/index.html', 'utf8')
  .replace('<!-- STYLES -->', () => '<style>' + stylesheet.code + '</style>')
  .replace('<!-- APP -->', () => '<script type="module">' + app.outputFiles[0].text + '</script>')
  .replace('class="hero-card" aria-label=', 'class="hero-card" style="--sample-pct:' + percent + '%" aria-label=')
  .replace('id="sample-savings">—', () => 'id="sample-savings">' + money(overview.annual))
  .replace('id="sample-current">—', () => 'id="sample-current">' + money(overview.current))
  .replace('id="sample-target">—', () => 'id="sample-target">' + money(overview.optimized))
  .replace('id="sample-percent">—', 'id="sample-percent">−' + percent + '%');

const pagesBase = process.env.PAGES_BASE;
if (pagesBase) {
  html = html
    .replaceAll(/(href|src)="\//g, '$1="' + pagesBase + '/')
    .replace('<!-- REPORT_META -->', '<meta name="static-preview" content="true">')
    .replace('<main id="main">', '<main id="main"><p class="preview-note">Calculator preview. AI intake, public report links and email require the server deployment.</p>');
}
mkdirSync('dist', { recursive: true });
cpSync('public/mark.svg', 'dist/mark.svg');
writeFileSync('dist/index.html', html);
