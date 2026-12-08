"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotifikasiEntity = void 0;
function mapNotificationRow(row) {
    return {
        idNotifikasi: row.id_notifikasi,
        idPengguna: row.id_pengguna,
        idPermohonan: row.id_permohonan,
        subjek: row.subjek,
        pesan: row.pesan,
        saluran: row.saluran,
        tautanAksi: row.tautan_aksi,
        sudahDibaca: row.sudah_dibaca === 1,
        waktuKirim: row.waktu_kirim
    };
}
class NotifikasiEntity {
    db;
    constructor(db) {
        this.db = db;
    }
    kirim(input) {
        const hasil = this.db
            .prepare(`INSERT INTO notifications (
          id_pengguna,
          id_permohonan,
          subjek,
          pesan,
          saluran,
          tautan_aksi,
          waktu_kirim
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(input.idPengguna, input.idPermohonan ?? null, input.subjek, input.pesan, input.saluran ?? 'dashboard', input.tautanAksi ?? null, new Date().toISOString());
        return Number(hasil.lastInsertRowid);
    }
    findByUser(idPengguna) {
        const rows = this.db
            .prepare(`SELECT *
         FROM notifications
         WHERE id_pengguna = ?
         ORDER BY waktu_kirim DESC, id_notifikasi DESC`)
            .all(idPengguna);
        return rows.map(mapNotificationRow);
    }
    markRead(idNotifikasi, idPengguna) {
        const hasil = this.db
            .prepare(`UPDATE notifications
         SET sudah_dibaca = 1
         WHERE id_notifikasi = ? AND id_pengguna = ?`)
            .run(idNotifikasi, idPengguna);
        return Number(hasil.changes) > 0;
    }
}
exports.NotifikasiEntity = NotifikasiEntity;
