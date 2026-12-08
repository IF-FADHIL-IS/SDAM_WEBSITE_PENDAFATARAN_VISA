
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createConnection, applySchema } from '../../src/db/connection';
import { seedDatabase } from '../../src/db/seed';

test('koneksi SQLite berhasil dibuat', () => {
  const db = createConnection(':memory:');
  assert.ok(db);
  db.close();
});

test('seluruh 11 tabel berhasil dibuat', () => {
  const db = createConnection(':memory:');
  applySchema(db);

  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
  ).all();

  assert.equal(tables.length, 11);
  db.close();
});

test('foreign key aktif dan database valid', () => {
  const db = createConnection(':memory:');
  applySchema(db);

  assert.equal(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1);
  assert.equal(db.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);

  db.close();
});

test('seeding menghasilkan 4 visa dan 15 persyaratan', () => {
  const db = createConnection(':memory:');
  seedDatabase(db);

  assert.equal(
    db.prepare('SELECT COUNT(*) AS jumlah FROM visa_types').get()?.jumlah,
    4
  );
  assert.equal(
    db.prepare('SELECT COUNT(*) AS jumlah FROM visa_requirements').get()?.jumlah,
    15
  );

  db.close();
});

test('seeding menghasilkan 2 akun Petugas dengan hash bcrypt', () => {
  const db = createConnection(':memory:');
  seedDatabase(db);

  const users = db.prepare(
    "SELECT kata_sandi FROM users WHERE peran = 'PETUGAS'"
  ).all() as Array<{ kata_sandi: string }>;

  assert.equal(users.length, 2);

  for (const user of users) {
    assert.match(user.kata_sandi, /^\$2[aby]\$10\$/);
    assert.equal(user.kata_sandi.length, 60);
  }

  db.close();
});
