import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import {
  SEEDED_OFFICERS,
  SIMULATION_VISA_TYPES
} from '../config/constants';
import { envConfig } from '../config/env';
import { applySchema, createConnection } from './connection';

export interface SeedSummary {
  visaTypesInserted: number;
  requirementsInserted: number;
  officersInserted: number;
}

/**
 * Mengisi data awal prototipe secara idempoten:
 * 1. 4 jenis visa simulasi (P-09) beserta persyaratan dokumen berbeda.
 * 2. Akun awal Petugas (P-07) dengan kata sandi yang di-hash menggunakan bcryptjs.
 */
export function seedDatabase(db: DatabaseSync): SeedSummary {
  applySchema(db);

  let visaTypesInserted = 0;
  let requirementsInserted = 0;
  let officersInserted = 0;

  const insertVisaType = db.prepare(`
    INSERT OR IGNORE INTO visa_types (
      kode_jenis, nama_jenis, biaya, masa_berlaku, negara_dikecualikan_json
    ) VALUES (?, ?, ?, ?, ?)
  `);

  const selectVisaTypeByCode = db.prepare(`
    SELECT id_jenis FROM visa_types WHERE kode_jenis = ?
  `);

  const insertRequirement = db.prepare(`
    INSERT OR IGNORE INTO visa_requirements (
      id_jenis, kode_dokumen, nama_dokumen, format_diizinkan, maks_ukuran_byte, wajib, urutan
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const selectUserByEmail = db.prepare(`
    SELECT id_pengguna FROM users WHERE email = ?
  `);

  const insertUser = db.prepare(`
    INSERT INTO users (nama, email, kata_sandi, peran, gagal_login, terkunci_sampai, created_at)
    VALUES (?, ?, ?, 'PETUGAS', 0, NULL, ?)
  `);

  const insertOfficer = db.prepare(`
    INSERT INTO officers (id_pengguna, nip, jabatan)
    VALUES (?, ?, ?)
  `);

  db.exec('BEGIN IMMEDIATE;');
  try {
    for (const visaType of SIMULATION_VISA_TYPES) {
      const vtResult = insertVisaType.run(
        visaType.kodeJenis,
        visaType.namaJenis,
        visaType.biaya,
        visaType.masaBerlaku,
        JSON.stringify(visaType.negaraDikecualikan)
      );
      if (vtResult.changes > 0) {
        visaTypesInserted += 1;
      }

      const vtRow = selectVisaTypeByCode.get(visaType.kodeJenis) as { id_jenis: number } | undefined;
      if (!vtRow) {
        throw new Error(`Gagal menemukan jenis visa setelah seed: ${visaType.kodeJenis}`);
      }

      for (const req of visaType.persyaratan) {
        const reqResult = insertRequirement.run(
          vtRow.id_jenis,
          req.kodeDokumen,
          req.namaDokumen,
          req.formatDiizinkan,
          req.maksUkuranByte,
          req.wajib ? 1 : 0,
          req.urutan
        );
        if (reqResult.changes > 0) {
          requirementsInserted += 1;
        }
      }
    }

    const nowIso = new Date().toISOString();
    for (const officer of SEEDED_OFFICERS) {
      const existing = selectUserByEmail.get(officer.email) as { id_pengguna: number } | undefined;
      if (existing) {
        continue;
      }

      const passwordHash = bcrypt.hashSync(
        officer.plainPasswordForSeedOnly,
        envConfig.bcryptSaltRounds
      );
      const userResult = insertUser.run(officer.nama, officer.email, passwordHash, nowIso);
      const newUserId = Number(userResult.lastInsertRowid);
      insertOfficer.run(newUserId, officer.nip, officer.jabatan);
      officersInserted += 1;
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return {
    visaTypesInserted,
    requirementsInserted,
    officersInserted
  };
}

if (require.main === module) {
  const db = createConnection(envConfig.dbPath);
  try {
    const summary = seedDatabase(db);
    console.log('[db:seed] Selesai:', JSON.stringify(summary));
  } finally {
    db.close();
  }
}
