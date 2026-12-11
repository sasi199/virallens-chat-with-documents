/**
 * Runs a command against a throwaway PostgreSQL server, then deletes that server:
 *   node scripts/with-temp-postgres.mjs <command> [args...]
 * The command receives TEST_DATABASE_URL. Your own database is never touched.
 *
 * Set TEST_DATABASE_URL to use an existing test database instead, or PG_BIN if the PostgreSQL
 * programs are not found. Without either, the command still runs, but database tests are skipped.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';

const extension = process.platform === 'win32' ? '.exe' : '';

function findPostgres() {
  const roots = ['C:/Program Files/PostgreSQL', '/usr/lib/postgresql', '/opt/homebrew/opt'];
  const installed = roots.filter(existsSync).flatMap((root) =>
    readdirSync(root)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((version) => path.join(root, version, 'bin')),
  );
  return [process.env.PG_BIN, ...installed].find(
    (bin) => bin && existsSync(path.join(bin, `initdb${extension}`)),
  );
}

function freePort() {
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function run(program, args, options = {}) {
  const { status, error } = spawnSync(program, args, options);
  if (error || status !== 0) throw new Error(`${path.basename(program)} failed`);
}

function runCommand(env) {
  const [program, ...args] = process.argv.slice(2);
  const { status } = spawnSync(process.execPath, [program, ...args], { stdio: 'inherit', env });
  return status ?? 1;
}

const bin = findPostgres();

if (process.env.TEST_DATABASE_URL || !bin) {
  if (!process.env.TEST_DATABASE_URL) {
    console.warn('PostgreSQL programs not found (set PG_BIN). Database tests will NOT run.');
  }
  process.exit(runCommand(process.env));
}

const folder = mkdtempSync(path.join(os.tmpdir(), 'virallens-test-'));
const data = path.join(folder, 'data');
const pgCtl = path.join(bin, `pg_ctl${extension}`);
let status = 1;
try {
  const port = await freePort();
  run(path.join(bin, `initdb${extension}`), [
    ...['-D', data, '-U', 'test', '-A', 'trust', '-E', 'UTF8', '--no-locale', '--no-sync'],
  ], { stdio: 'ignore' });
  run(pgCtl, [
    ...['start', '-w', '-D', data, '-l', path.join(folder, 'log')],
    ...['-o', `-p ${port} -c listen_addresses=127.0.0.1`],
  ], { stdio: 'ignore' });
  run(path.join(bin, `createdb${extension}`), [
    ...['-h', '127.0.0.1', '-p', String(port), '-U', 'test', 'virallens_test'],
  ]);
  status = runCommand({
    ...process.env,
    TEST_DATABASE_URL: `postgresql://test@127.0.0.1:${port}/virallens_test?schema=public`,
  });
} finally {
  spawnSync(pgCtl, ['stop', '-D', data, '-m', 'immediate'], { stdio: 'ignore' });
  rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
process.exit(status);
