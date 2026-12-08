"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JenisVisaEntity = void 0;
function mapVisaType(row) {
    let negaraDikecualikan = [];
    try {
        const parsed = JSON.parse(row.negara_dikecualikan_json);
        if (Array.isArray(parsed)) {
            negaraDikecualikan = parsed.map(String);
        }
    }
    catch {
        negaraDikecualikan = [];
    }
    return {
        idJenis: row.id_jenis,
        kodeJenis: row.kode_jenis,
        namaJenis: row.nama_jenis,
        biaya: row.biaya,
        masaBerlaku: row.masa_berlaku,
        negaraDikecualikan
    };
}
function mapRequirement(row) {
    return {
        idSyarat: row.id_syarat,
        idJenis: row.id_jenis,
        kodeDokumen: row.kode_dokumen,
        namaDokumen: row.nama_dokumen,
        formatDiizinkan: row.format_diizinkan,
        maksUkuranByte: row.maks_ukuran_byte,
        wajib: row.wajib === 1,
        urutan: row.urutan
    };
}
class JenisVisaEntity {
    db;
    constructor(db) {
        this.db = db;
    }
    daftarSemua() {
        const rows = this.db
            .prepare('SELECT * FROM visa_types ORDER BY id_jenis ASC')
            .all();
        return rows.map(mapVisaType);
    }
    cariBerdasarkanKode(kodeJenis) {
        const row = this.db
            .prepare('SELECT * FROM visa_types WHERE UPPER(kode_jenis) = UPPER(?)')
            .get(kodeJenis.trim());
        return row ? mapVisaType(row) : undefined;
    }
    cariBerdasarkanId(idJenis) {
        const row = this.db
            .prepare('SELECT * FROM visa_types WHERE id_jenis = ?')
            .get(idJenis);
        return row ? mapVisaType(row) : undefined;
    }
    daftarPersyaratan(idJenis) {
        const rows = this.db
            .prepare(`SELECT * FROM visa_requirements
         WHERE id_jenis = ?
         ORDER BY urutan ASC, id_syarat ASC`)
            .all(idJenis);
        return rows.map(mapRequirement);
    }
    cariSyaratBerdasarkanId(idSyarat) {
        const row = this.db
            .prepare('SELECT * FROM visa_requirements WHERE id_syarat = ?')
            .get(idSyarat);
        return row ? mapRequirement(row) : undefined;
    }
}
exports.JenisVisaEntity = JenisVisaEntity;
