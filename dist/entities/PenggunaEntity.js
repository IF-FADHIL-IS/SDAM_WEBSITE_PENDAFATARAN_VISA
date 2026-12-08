"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PenggunaEntity = void 0;
// Memetakan baris hasil node:sqlite (null-prototype) ke objek biasa agar aman di EJS/JSON.
function toPlain(row) {
    if (!row || typeof row !== 'object') {
        return undefined;
    }
    return { ...row };
}
class PenggunaEntity {
    db;
    constructor(db) {
        this.db = db;
    }
    cariBerdasarkanEmail(email) {
        const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
        return toPlain(row);
    }
    cariBerdasarkanId(id) {
        const row = this.db.prepare('SELECT * FROM users WHERE id_pengguna = ?').get(id);
        return toPlain(row);
    }
    cariPemohonBerdasarkanId(id) {
        const row = this.db.prepare('SELECT * FROM applicants WHERE id_pengguna = ?').get(id);
        return toPlain(row);
    }
    cariPemohonBerdasarkanPaspor(noPaspor) {
        const row = this.db.prepare('SELECT * FROM applicants WHERE no_paspor = ?').get(noPaspor.trim().toUpperCase());
        return toPlain(row);
    }
    cariPemohonBerdasarkanToken(token) {
        const row = this.db.prepare('SELECT * FROM applicants WHERE token_aktivasi = ?').get(token);
        return toPlain(row);
    }
    cariPemohonBerdasarkanNotifikasiAktivasi(tautanAksi) {
        const row = this.db.prepare(`
      SELECT a.*
      FROM notifications n
      INNER JOIN applicants a ON a.id_pengguna = n.id_pengguna
      WHERE LOWER(n.tautan_aksi) = LOWER(?)
      ORDER BY n.id_notifikasi DESC
      LIMIT 1
    `).get(tautanAksi);
        return toPlain(row);
    }
    cariPetugasBerdasarkanId(id) {
        const row = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, o.nip, o.jabatan
      FROM users u
      INNER JOIN officers o ON o.id_pengguna = u.id_pengguna
      WHERE u.id_pengguna = ?
    `).get(id);
        return toPlain(row);
    }
    daftarPetugas() {
        const rows = this.db.prepare(`
      SELECT u.id_pengguna, u.nama, u.email, o.nip, o.jabatan
      FROM users u
      INNER JOIN officers o ON o.id_pengguna = u.id_pengguna
      ORDER BY u.id_pengguna ASC
    `).all();
        return rows.map((row) => ({ ...row }));
    }
    buatPemohon(data, hashPassword, tokenAktivasi = null, tokenKadaluarsa = null) {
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
            const akun = transaksi.run(data.nama.trim(), data.email.trim().toLowerCase(), hashPassword, waktuSekarang);
            const id = Number(akun.lastInsertRowid);
            buatPemohon.run(id, data.kewarganegaraan.trim(), data.no_paspor.trim().toUpperCase(), data.tgl_lahir, tokenAktivasi, tokenKadaluarsa);
            this.db.exec('COMMIT');
            return id;
        }
        catch (error) {
            this.db.exec('ROLLBACK');
            throw error;
        }
    }
    simpanTokenAktivasi(id, token, kadaluarsa) {
        this.db.prepare(`
      UPDATE applicants
      SET token_aktivasi = ?, token_kadaluarsa = ?
      WHERE id_pengguna = ?
    `).run(token, kadaluarsa, id);
    }
    aktifkanAkun(id) {
        this.db.prepare(`
      UPDATE applicants
      SET status_aktif = 1,
          token_aktivasi = NULL,
          token_kadaluarsa = NULL
      WHERE id_pengguna = ?
    `).run(id);
    }
    catatGagalLogin(id, gagalLogin, terkunciSampai) {
        this.db.prepare(`
      UPDATE users
      SET gagal_login = ?, terkunci_sampai = ?
      WHERE id_pengguna = ?
    `).run(gagalLogin, terkunciSampai, id);
    }
    resetGagalLogin(id) {
        this.db.prepare(`
      UPDATE users
      SET gagal_login = 0, terkunci_sampai = NULL
      WHERE id_pengguna = ?
    `).run(id);
    }
}
exports.PenggunaEntity = PenggunaEntity;
