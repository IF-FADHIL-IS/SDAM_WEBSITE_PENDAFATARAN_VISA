"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PermohonanEntity = void 0;
const node_crypto_1 = require("node:crypto");
function mapApplicationJoin(row) {
    return {
        idPermohonan: row.id_permohonan,
        nomorPermohonan: row.nomor_permohonan,
        idPemohon: row.id_pemohon,
        idJenis: row.id_jenis,
        namaSesuaiPaspor: row.nama_sesuai_paspor,
        noPaspor: row.no_paspor,
        tglLahir: row.tgl_lahir,
        tglBerlakuPaspor: row.tgl_berlaku_paspor,
        tglKedatangan: row.tgl_kedatangan,
        tujuan: row.tujuan,
        alamatTinggal: row.alamat_tinggal,
        status: row.status,
        tglPengajuan: row.tgl_pengajuan,
        updatedAt: row.updated_at,
        kodeJenis: row.kode_jenis,
        namaJenis: row.nama_jenis,
        biaya: row.biaya,
        masaBerlaku: row.masa_berlaku,
        namaAkunPemohon: row.nama_akun_pemohon,
        emailPemohon: row.email_pemohon,
        kewarganegaraan: row.kewarganegaraan
    };
}
const BASE_SELECT_SQL = `
  SELECT a.*,
         vt.kode_jenis,
         vt.nama_jenis,
         vt.biaya,
         vt.masa_berlaku,
         u.nama AS nama_akun_pemohon,
         u.email AS email_pemohon,
         ap.kewarganegaraan
  FROM applications a
  INNER JOIN visa_types vt ON vt.id_jenis = a.id_jenis
  INNER JOIN applicants ap ON ap.id_pengguna = a.id_pemohon
  INNER JOIN users u ON u.id_pengguna = a.id_pemohon
`;
class PermohonanEntity {
    db;
    constructor(db) {
        this.db = db;
    }
    generateUniqueNumber() {
        const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        for (let attempt = 0; attempt < 10; attempt += 1) {
            const randPart = (0, node_crypto_1.randomBytes)(3).toString('hex').toUpperCase();
            const candidate = `VISA-${datePart}-${randPart}`;
            const existing = this.db
                .prepare('SELECT 1 FROM applications WHERE nomor_permohonan = ?')
                .get(candidate);
            if (!existing) {
                return candidate;
            }
        }
        throw new Error('Gagal menghasilkan nomor permohonan unik.');
    }
    buatDraf(input) {
        const nomorPermohonan = this.generateUniqueNumber();
        const nowIso = new Date().toISOString();
        const result = this.db
            .prepare(`INSERT INTO applications (
          nomor_permohonan,
          id_pemohon,
          id_jenis,
          nama_sesuai_paspor,
          no_paspor,
          tgl_lahir,
          tgl_berlaku_paspor,
          tgl_kedatangan,
          tujuan,
          alamat_tinggal,
          status,
          tgl_pengajuan,
          updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draf', ?, ?)`)
            .run(nomorPermohonan, input.idPemohon, input.idJenis, input.namaSesuaiPaspor, input.noPaspor, input.tglLahir, input.tglBerlakuPaspor, input.tglKedatangan, input.tujuan, input.alamatTinggal, nowIso, nowIso);
        return {
            idPermohonan: Number(result.lastInsertRowid),
            nomorPermohonan
        };
    }
    perbaruiData(idPermohonan, idPemohon, input) {
        const nowIso = new Date().toISOString();
        const result = this.db
            .prepare(`UPDATE applications
         SET nama_sesuai_paspor = ?,
             no_paspor = ?,
             tgl_lahir = ?,
             tgl_berlaku_paspor = ?,
             tgl_kedatangan = ?,
             tujuan = ?,
             alamat_tinggal = ?,
             updated_at = ?
         WHERE id_permohonan = ?
           AND id_pemohon = ?
           AND status IN ('Draf', 'Perlu Perbaikan')`)
            .run(input.namaSesuaiPaspor, input.noPaspor, input.tglLahir, input.tglBerlakuPaspor, input.tglKedatangan, input.tujuan, input.alamatTinggal, nowIso, idPermohonan, idPemohon);
        return Number(result.changes) > 0;
    }
    ubahStatus(idPermohonan, statusBaru) {
        const nowIso = new Date().toISOString();
        const result = this.db
            .prepare(`UPDATE applications
         SET status = ?, updated_at = ?
         WHERE id_permohonan = ?`)
            .run(statusBaru, nowIso, idPermohonan);
        return Number(result.changes) > 0;
    }
    cariBerdasarkanId(idPermohonan) {
        const row = this.db
            .prepare(`${BASE_SELECT_SQL} WHERE a.id_permohonan = ?`)
            .get(idPermohonan);
        return row ? mapApplicationJoin(row) : undefined;
    }
    daftarUntukPemohon(idPemohon) {
        const rows = this.db
            .prepare(`${BASE_SELECT_SQL}
         WHERE a.id_pemohon = ?
         ORDER BY a.updated_at DESC, a.id_permohonan DESC`)
            .all(idPemohon);
        return rows.map(mapApplicationJoin);
    }
    cariAntreanPetugas(filter = {}) {
        const conditions = ["a.status <> 'Draf'"];
        const params = [];
        if (filter.status && filter.status !== 'SEMUA') {
            conditions.push('a.status = ?');
            params.push(filter.status);
        }
        if (filter.kodeJenis && filter.kodeJenis !== 'SEMUA') {
            conditions.push('vt.kode_jenis = ?');
            params.push(filter.kodeJenis);
        }
        if (filter.q && filter.q.trim() !== '') {
            const pattern = `%${filter.q.trim().toLowerCase()}%`;
            conditions.push('(LOWER(a.nomor_permohonan) LIKE ? OR LOWER(a.nama_sesuai_paspor) LIKE ? OR LOWER(a.no_paspor) LIKE ?)');
            params.push(pattern, pattern, pattern);
        }
        const sql = `${BASE_SELECT_SQL}
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        CASE a.status
          WHEN 'Menunggu Verifikasi' THEN 1
          WHEN 'Perlu Perbaikan' THEN 2
          WHEN 'Menunggu Pembayaran' THEN 3
          WHEN 'Disetujui' THEN 4
          WHEN 'Ditolak' THEN 5
          ELSE 6
        END ASC,
        a.updated_at DESC,
        a.id_permohonan DESC`;
        const rows = this.db.prepare(sql).all(...params);
        return rows.map(mapApplicationJoin);
    }
}
exports.PermohonanEntity = PermohonanEntity;
