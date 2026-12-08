
import { DatabaseSync } from 'node:sqlite';

export interface Pengguna {
  id_pengguna: number;
  nama: string;
  email: string;
  kata_sandi: string;
  peran: 'PEMOHON' | 'PETUGAS' | 'ADMIN';
  status_aktif: number;
  deleted_at: string | null;
  gagal_login: number;
  terkunci_sampai: string | null;
  created_at: string;
}

export interface PemohonRow {
  id_pengguna: number;
  kewarganegaraan: string;
  no_paspor: string;
  tgl_lahir: string;
  status_aktif: number;
  token_aktivasi: string | null;
  token_kadaluarsa: string | null;
}

export interface PetugasRow {
  id_pengguna: number;
  nama: string;
  email: string;
  nip: string;
  jabatan: string;
}

export interface DataRegistrasi {
  nama: string;
  email: string;
  kata_sandi: string;
  kewarganegaraan: string;
  no_paspor: string;
  tgl_lahir: string;
}

// Memetakan baris hasil node:sqlite (null-prototype) ke objek biasa agar aman di EJS/JSON.
function toPlain<T extends object>(row: unknown): T | undefined {
  if (!row || typeof row !== 'object') {
    return undefined;
  }
  return { ...(row as T) };
}

export class PenggunaEntity {
  constructor(private readonly db: DatabaseSync) {}

  cariBerdasarkanEmail(email: string): Pengguna | undefined {
    const row = this.db.prepare(
      'SELECT * FROM users WHERE email = ?'
    ).get(email.trim().toLowerCase());
    return toPlain<Pengguna>(row);
  }

  cariBerdasarkanId(id: number): Pengguna | undefined {
    const row = this.db.prepare(
      'SELECT * FROM users WHERE id_pengguna = ?'
    ).get(id);
    return toPlain<Pengguna>(row);
  }

  cariPemohonBerdasarkanId(id: number): PemohonRow | undefined {
    const row = this.db.prepare(
      'SELECT * FROM applicants WHERE id_pengguna = ?'
    ).get(id);
    return toPlain<PemohonRow>(row);
  }

  cariPemohonBerdasarkanPaspor(noPaspor: string): PemohonRow | undefined {
    const row = this.db.prepare(
      'SELECT * FROM applicants WHERE no_paspor = ?'
    ).get(noPaspor.trim().toUpperCase());
    return toPlain<PemohonRow>(row);
  }

  cariPemohonBerdasarkanToken(token: string): PemohonRow | undefined {
    const row = this.db.prepare(
      'SELECT * FROM applicants WHERE token_aktivasi = ?'
    ).get(token);
    return toPlain<PemohonRow>(row);
  }

  cariPemohonBerdasarkanNotifikasiAktivasi(tautanAksi: string): PemohonRow | undefined {
    const row = this.db.prepare(`
      SELECT a.*
      FROM notifications n
      INNER JOIN applicants a ON a.id_pengguna = n.id_pengguna
      WHERE LOWER(n.tautan_aksi) = LOWER(?)
      ORDER BY n.id_notifikasi DESC
      LIMIT 1
    `).get(tautanAksi);
    return toPlain<PemohonRow>(row);
  }

  cariPetugasBerdasarkanId(id: number): PetugasRow | undefined {
    const row = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, o.nip, o.jabatan
      FROM users u
      INNER JOIN officers o ON o.id_pengguna = u.id_pengguna
      WHERE u.id_pengguna = ?
    `).get(id);
    return toPlain<PetugasRow>(row);
  }

  daftarPetugas(): PetugasRow[] {
    const rows = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, o.nip, o.jabatan
      FROM users u
      INNER JOIN officers o ON o.id_pengguna = u.id_pengguna
      ORDER BY u.id_pengguna ASC
    `).all();
    return rows.map((row) => ({ ...(row as unknown as PetugasRow) }));
  }

  buatPemohon(
    data: DataRegistrasi,
    hashPassword: string,
    tokenAktivasi: string | null = null,
    tokenKadaluarsa: string | null = null
  ): number {
    const waktuSekarang = new Date().toISOString();

    const transaksi = this.db.prepare(`
      INSERT INTO users (nama, email, kata_sandi, peran, created_at)
      VALUES (?, ?, ?, 'PEMOHON', ?)
    `);

    const buatPemohon = this.db.prepare(`
      INSERT INTO applicants
      (id_pengguna, kewarganegaraan, no_paspor, tgl_lahir, token_aktivasi, token_kadaluarsa)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN');

    try {
      const akun = transaksi.run(
        data.nama.trim(),
        data.email.trim().toLowerCase(),
        hashPassword,
        waktuSekarang
      );

      const id = Number(akun.lastInsertRowid);

      buatPemohon.run(
        id,
        data.kewarganegaraan.trim(),
        data.no_paspor.trim().toUpperCase(),
        data.tgl_lahir,
        tokenAktivasi,
        tokenKadaluarsa
      );

      this.db.exec('COMMIT');
      return id;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  simpanTokenAktivasi(id: number, token: string, kadaluarsa: string): void {
    this.db.prepare(`
      UPDATE applicants
      SET token_aktivasi = ?, token_kadaluarsa = ?
      WHERE id_pengguna = ?
    `).run(token, kadaluarsa, id);
  }

  aktifkanAkun(id: number): void {
    this.db.prepare(`
      UPDATE applicants
      SET status_aktif = 1,
          token_aktivasi = NULL,
          token_kadaluarsa = NULL
      WHERE id_pengguna = ?
    `).run(id);
  }

  catatGagalLogin(id: number, gagalLogin: number, terkunciSampai: string | null): void {
    this.db.prepare(`
      UPDATE users
      SET gagal_login = ?, terkunci_sampai = ?
      WHERE id_pengguna = ?
    `).run(gagalLogin, terkunciSampai, id);
  }

  resetGagalLogin(id: number): void {
    this.db.prepare(`
      UPDATE users
      SET gagal_login = 0, terkunci_sampai = NULL
      WHERE id_pengguna = ?
    `).run(id);
  }
}
