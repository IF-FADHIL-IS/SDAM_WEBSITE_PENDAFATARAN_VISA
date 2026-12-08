"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KontrolVisa = void 0;
const JenisVisaEntity_1 = require("../entities/JenisVisaEntity");
class KontrolVisa {
    jenisVisaEntity;
    constructor(db) {
        this.jenisVisaEntity = new JenisVisaEntity_1.JenisVisaEntity(db);
    }
    daftarJenisVisa() {
        const types = this.jenisVisaEntity.daftarSemua();
        return types.map((vt) => ({
            ...vt,
            persyaratan: this.jenisVisaEntity.daftarPersyaratan(vt.idJenis)
        }));
    }
    detailJenisVisa(kodeJenis) {
        const vt = this.jenisVisaEntity.cariBerdasarkanKode(kodeJenis);
        if (!vt) {
            return null;
        }
        return {
            ...vt,
            persyaratan: this.jenisVisaEntity.daftarPersyaratan(vt.idJenis)
        };
    }
}
exports.KontrolVisa = KontrolVisa;
