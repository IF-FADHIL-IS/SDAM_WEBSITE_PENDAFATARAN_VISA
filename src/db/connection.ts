import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { envConfig } from '../config/env';

let singletonDb: DatabaseSync | null = null;

/**
 * Mengembalikan path schema.sql secara aman baik dari src/db maupun dist/db.
 */
export function resolveSchemaPath(): string {
  const localPath = path.join(__dirname, 'schema.sql');
  if (fs.existsSync(localPath)) {
    return localPath;
  }
  return path.resolve(__dirname, '..', '..', 'src', 'db', 'schema.sql');
}

/**
 * Membuka koneksi baru SQLite menggunakan modul bawaan node:sqlite
 * dan langsung mengaktifkan PRAGMA foreign_keys = ON.
 */
export function createConnection(dbPath: string = envConfig.dbPath): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  return db;
}

/**
 * Memastikan tabel users pada DB lama mengizinkan peran ADMIN tanpa menghapus atau mengubah data lama.
 */
function ensureAdminRoleSupported(db: DatabaseSync): void {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .get() as { sql?: string } | undefined;

  if (!row?.sql || row.sql.includes("'ADMIN'")) {
    return;
  }

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(`
      CREATE TABLE users_new (
        id_pengguna     INTEGER PRIMARY KEY AUTOINCREMENT,
        nama            TEXT    NOT NULL,
        email           TEXT    NOT NULL UNIQUE,
        kata_sandi      TEXT    NOT NULL,
        peran           TEXT    NOT NULL CHECK (peran IN ('PEMOHON', 'PETUGAS', 'ADMIN')),
        status_aktif    INTEGER NOT NULL DEFAULT 1 CHECK (status_aktif IN (0, 1)),
        deleted_at      TEXT    NULL,
        gagal_login     INTEGER NOT NULL DEFAULT 0,
        terkunci_sampai TEXT    NULL,
        created_at      TEXT    NOT NULL
      );
      INSERT INTO users_new (id_pengguna, nama, email, kata_sandi, peran, gagal_login, terkunci_sampai, created_at)
      SELECT id_pengguna, nama, email, kata_sandi, peran, gagal_login, terkunci_sampai, created_at FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    db.exec('PRAGMA foreign_keys = ON;');
    throw error;
  }
  db.exec('PRAGMA foreign_keys = ON;');
  const fkIssues = db.prepare('PRAGMA foreign_key_check').all();
  if (fkIssues.length > 0) {
    throw new Error('Integritas foreign key gagal setelah migrasi peran ADMIN.');
  }
}

/**
 * Menambahkan kolom status akun pada tabel users lama tanpa menghapus data.
 */
function ensureUserAccountColumns(db: DatabaseSync): void {
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{
    name: string;
  }>;
  const names = new Set(columns.map((column) => column.name));

  if (!names.has('status_aktif')) {
    db.exec(
      'ALTER TABLE users ADD COLUMN status_aktif INTEGER NOT NULL DEFAULT 1 CHECK (status_aktif IN (0, 1));'
    );
  }

  if (!names.has('deleted_at')) {
    db.exec('ALTER TABLE users ADD COLUMN deleted_at TEXT NULL;');
  }

  db.exec(`
    UPDATE users
    SET status_aktif = COALESCE(
      (SELECT a.status_aktif FROM applicants a WHERE a.id_pengguna = users.id_pengguna),
      status_aktif
    )
    WHERE peran = 'PEMOHON'
  `);
}

/**
 * Menerapkan seluruh DDL 11 tabel dari schema.sql pada koneksi SQLite yang diberikan.
 */
export function applySchema(db: DatabaseSync): void {
  db.exec('PRAGMA foreign_keys = ON;');
  const schemaSql = fs.readFileSync(resolveSchemaPath(), 'utf8');
  db.exec(schemaSql);
  ensureAdminRoleSupported(db);
  ensureUserAccountColumns(db);
}

/**
 * Mengambil koneksi singleton aplikasi (memastikan schema sudah diterapkan).
 */
export function getDb(): DatabaseSync {
  if (!singletonDb) {
    singletonDb = createConnection(envConfig.dbPath);
    applySchema(singletonDb);
  }
  return singletonDb;
}

/**
 * Menutup koneksi singleton apabila sedang terbuka.
 */
export function closeDb(): void {
  if (singletonDb) {
    singletonDb.close();
    singletonDb = null;
  }
}
