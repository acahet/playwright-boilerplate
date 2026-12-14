import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

// lint-staged supplies paths. Only a bare npm run format should scan the repository.
const paths = process.argv.slice(2);
const prettier = createRequire(import.meta.url).resolve('prettier/bin/prettier.cjs');
execFileSync(
  process.execPath,
  [prettier, '--write', '--ignore-unknown', ...(paths.length ? paths : ['.'])],
  {
    stdio: 'inherit',
  }
);
