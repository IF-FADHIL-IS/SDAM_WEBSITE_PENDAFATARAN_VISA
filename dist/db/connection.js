"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveSchemaPath = resolveSchemaPath;
exports.createConnection = createConnection;
exports.applySchema = applySchema;
exports.getDb = getDb;
exports.closeDb = closeDb;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const node_sqlite_1 = require("node:sqlite");
const env_1 = require("../config/env");
let singletonDb = null;
/**
 * Mengembalikan path schema.sql secara aman baik dari src/db maupun dist/db.
 */
function resolveSchemaPath() {
    const localPath = path_1.default.join(__dirname, 'schema.sql');
    if (fs_1.default.existsSync(localPath)) {
        return localPath;
    }
    return path_1.default.resolve(__dirname, '..', '..', 'src', 'db', 'schema.sql');
}
/**
 * Membuka koneksi baru SQLite menggunakan modul bawaan node:sqlite
 * dan langsung mengaktifkan PRAGMA foreign_keys = ON.
 */
function createConnection(dbPath = env_1.envConfig.dbPath) {
    if (dbPath !== ':memory:') {
        const dir = path_1.default.dirname(dbPath);
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    const db = new node_sqlite_1.DatabaseSync(dbPath);
    db.exec('PRAGMA foreign_keys = ON;');
    return db;
}
/**
 * Memastikan tabel users pada DB lama mengizinkan peran ADMIN tanpa menghapus atau mengubah data lama.
 */
function ensureAdminRoleSupported(db) {
    const row = db
        .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
        .get();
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
    }
    catch (error) {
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
function ensureUserAccountColumns(db) {
    const columns = db.prepare('PRAGMA table_info(users)').all();
    const names = new Set(columns.map((column) => column.name));
    if (!names.has('status_aktif')) {
        db.exec('ALTER TABLE users ADD COLUMN status_aktif INTEGER NOT NULL DEFAULT 1 CHECK (status_aktif IN (0, 1));');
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
function applySchema(db) {
    db.exec('PRAGMA foreign_keys = ON;');
    const schemaSql = fs_1.default.readFileSync(resolveSchemaPath(), 'utf8');
    db.exec(schemaSql);
    ensureAdminRoleSupported(db);
    ensureUserAccountColumns(db);
}
/**
 * Mengambil koneksi singleton aplikasi (memastikan schema sudah diterapkan).
 */
function getDb() {
    if (!singletonDb) {
        singletonDb = createConnection(env_1.envConfig.dbPath);
        applySchema(singletonDb);
    }
    return singletonDb;
}
/**
 * Menutup koneksi singleton apabila sedang terbuka.
 */
function closeDb() {
    if (singletonDb) {
        singletonDb.close();
        singletonDb = null;
    }
}
