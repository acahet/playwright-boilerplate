import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { quarantineViolations } from './quarantine.ts';

const staged = process.argv[2] === '--staged';
const files = staged
  ? process.argv
      .slice(3)
      .map((file) => path.relative(process.cwd(), file).split(path.sep).join('/'))
  : execFileSync('git', ['ls-files', '-z', '--', 'src/tests'], { encoding: 'utf8' }).split('\0');

for (const file of files) {
  if (!/^src\/tests\/.*\.spec\.ts$/.test(file)) continue;
  const source = staged
    ? execFileSync('git', ['show', ':./' + file], { encoding: 'utf8' })
    : readFileSync(file, 'utf8');
  for (const error of quarantineViolations(source)) {
    console.error(`${file}:${error}`);
    process.exitCode = 1;
  }
}
