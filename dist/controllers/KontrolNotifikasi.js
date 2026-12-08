"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolNotifikasi = void 0;
const NotifikasiEntity_1 = require("../entities/NotifikasiEntity");
class KontrolNotifikasi {
    db;
    notifikasiEntity;
    constructor(db) {
        this.db = db;
        this.notifikasiEntity = new NotifikasiEntity_1.NotifikasiEntity(db);
    }
    kirim(idPengguna, subjek, pesan, tautanAksi = null, saluran = 'dashboard', idPermohonan = null) {
        return this.notifikasiEntity.kirim({
            idPengguna,
            idPermohonan,
            subjek,
            pesan,
            saluran,
            tautanAksi
        });
    }
    daftarUntukPengguna(idPengguna) {
        return this.notifikasiEntity.findByUser(idPengguna);
    }
    tandaiDibaca(idNotifikasi, idPengguna) {
        return this.notifikasiEntity.markRead(idNotifikasi, idPengguna);
    }
    apakahPemohonAktif(idPengguna) {
        const row = this.db
            .prepare('SELECT status_aktif FROM applicants WHERE id_pengguna = ?')
            .get(idPengguna);
        return row?.status_aktif === 1;
    }
}
exports.KontrolNotifikasi = KontrolNotifikasi;
