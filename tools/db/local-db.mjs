#!/usr/bin/env node
/**
 * Base locale de test (PostgreSQL + pgTAP + shim Supabase) :
 *   node tools/db/local-db.mjs start   → construit l'image, démarre, applique migrations + seed
 *   node tools/db/local-db.mjs reset   → recrée la base depuis zéro
 *   node tools/db/local-db.mjs test    → exécute supabase/tests/database/*.test.sql (TAP), échoue au moindre « not ok »
 *   node tools/db/local-db.mjs stop
 * URL : postgres://postgres:postgres@localhost:54329/postgres
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const IMAGE = 'irtiqa-pgtap:local';
const NAME = 'irtiqa-db';
const PORT = process.env.IRTIQA_DB_PORT || '54329';

const docker = (args, opts = {}) => execFileSync('docker', args, { encoding: 'utf8', ...opts });

function psql(sql, { file } = {}) {
  const args = ['exec', '-i', NAME, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A'];
  const input = file ? readFileSync(file, 'utf8') : sql;
  const r = spawnSync('docker', args, { input, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

function imageExists() {
  return spawnSync('docker', ['image', 'inspect', IMAGE], { stdio: 'ignore' }).status === 0;
}

function waitReady() {
  for (let i = 0; i < 60; i++) {
    const r = spawnSync('docker', ['exec', NAME, 'pg_isready', '-U', 'postgres', '-h', '127.0.0.1'], { encoding: 'utf8' });
    if (r.status === 0) {
      // l'image redémarre une fois après l'init : vérifier que le shim est en place
      const s = psql('select 1 from pg_roles where rolname = \'authenticated\';');
      if (s.code === 0 && s.out.trim() === '1') return;
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  throw new Error('La base ne répond pas');
}

function applySchema() {
  const migDir = join(root, 'supabase', 'migrations');
  for (const f of readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort()) {
    const r = psql(null, { file: join(migDir, f) });
    if (r.code !== 0) throw new Error(`Migration ${f} : ${r.err}`);
    console.log(`✓ migration ${f}`);
  }
  const s = psql(null, { file: join(root, 'supabase', 'seed.sql') });
  if (s.code !== 0) throw new Error(`Seed : ${s.err}`);
  console.log('✓ seed.sql');
}

function start() {
  if (!imageExists()) {
    console.log('Construction de l\'image PostgreSQL + pgTAP…');
    docker(['build', '-t', IMAGE, here], { stdio: 'inherit' });
  }
  spawnSync('docker', ['rm', '-f', NAME], { stdio: 'ignore' });
  docker(['run', '-d', '--name', NAME, '-e', 'POSTGRES_PASSWORD=postgres', '-p', `${PORT}:5432`, IMAGE]);
  waitReady();
  applySchema();
  console.log(`Base prête : postgres://postgres:postgres@localhost:${PORT}/postgres`);
}

function test() {
  const dir = join(root, 'supabase', 'tests', 'database');
  let failed = 0;
  let passed = 0;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    const r = psql(null, { file: join(dir, f) });
    const lines = r.out.split(/\r?\n/);
    const planLine = lines.find((l) => /^1\.\.\d+$/.test(l));
    const planned = planLine ? Number(planLine.slice(3)) : NaN;
    const oks = lines.filter((l) => /^ok \d+/.test(l));
    const notOks = lines.filter((l) => /^not ok \d+/.test(l));
    const ran = oks.length + notOks.length;
    const fileOk = r.code === 0 && notOks.length === 0 && ran === planned;
    passed += oks.length;
    failed += notOks.length + (fileOk ? 0 : notOks.length === 0 ? 1 : 0);
    console.log(`${fileOk ? '✓' : '✗'} ${f} : ${oks.length}/${planned} ok`);
    for (const l of notOks) console.log(`   ${l}`);
    if (!fileOk) {
      const diag = lines.filter((l) => l.startsWith('#')).slice(0, 30);
      if (diag.length) console.log(diag.map((l) => `   ${l}`).join('\n'));
      if (r.err.trim()) console.log(`   ${r.err.trim()}`);
    }
  }
  console.log(`\npgTAP : ${passed} ok, ${failed} échec(s)`);
  if (failed > 0) process.exit(1);
}

const cmd = process.argv[2];
try {
  if (cmd === 'start' || cmd === 'reset') start();
  else if (cmd === 'test') test();
  else if (cmd === 'stop') spawnSync('docker', ['rm', '-f', NAME], { stdio: 'inherit' });
  else {
    console.error('Usage : local-db.mjs start|reset|test|stop');
    process.exit(2);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
