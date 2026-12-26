import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';

execFileSync(process.execPath, ['node_modules/typescript/bin/tsc'], { stdio: 'inherit' });
mkdirSync('dist/app', { recursive: true });
cpSync('public', 'dist', { recursive: true });
for (const module of ['app', 'catalog', 'engine', 'schema', 'view']) {
  cpSync('build/' + module + '.js', 'dist/app/' + module + '.js');
}
