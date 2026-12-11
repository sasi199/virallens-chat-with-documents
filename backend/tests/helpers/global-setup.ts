import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export default function setup(): () => void {
  const url = process.env.TEST_DATABASE_URL;
  if (url) {
    // Tests erase every table, so refuse anything that is not clearly a test database.
    if (!new URL(url).pathname.includes('test')) {
      throw new Error('The TEST_DATABASE_URL database name must contain "test"');
    }
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    });
  }
  return () =>
    rmSync(path.join(os.tmpdir(), 'virallens-test-storage'), { recursive: true, force: true });
}
