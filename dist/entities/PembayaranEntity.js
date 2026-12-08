"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PembayaranEntity = void 0;
const node_crypto_1 = require("node:crypto");
function mapPayment(row) {
    return {
        idPembayaran: row.id_pembayaran,
        nomorBukti: row.nomor_bukti,
        idPermohonan: row.id_permohonan,
        jumlah: row.jumlah,
        metode: row.metode,
        tglBayar: row.tgl_bayar,
        statusBayar: row.status_bayar
    };
}
class PembayaranEntity {
    db;
    constructor(db) {
        this.db = db;
    }
    generateReceiptNumber() {
        const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        for (let attempt = 0; attempt < 10; attempt += 1) {
            const rand = (0, node_crypto_1.randomBytes)(3).toString('hex').toUpperCase();
            const candidate = `PAY-${datePart}-${rand}`;
            const existing = this.db
                .prepare('SELECT 1 FROM payments WHERE nomor_bukti = ?')
                .get(candidate);
            if (!existing) {
                return candidate;
            }
        }
        throw new Error('Gagal membuat nomor bukti pembayaran simulasi.');
    }
    cariBerdasarkanPermohonan(idPermohonan) {
        const row = this.db
            .prepare('SELECT * FROM payments WHERE id_permohonan = ?')
            .get(idPermohonan);
        return row ? mapPayment(row) : undefined;
    }
    simpanAtauPerbarui(idPermohonan, jumlah, metode, statusBayar) {
        const nomorBukti = this.generateReceiptNumber();
        const tglBayar = new Date().toISOString();
        const existing = this.cariBerdasarkanPermohonan(idPermohonan);
        if (existing) {
            this.db
                .prepare(`UPDATE payments
           SET nomor_bukti = ?,
               jumlah = ?,
               metode = ?,
               tgl_bayar = ?,
               status_bayar = ?
           WHERE id_permohonan = ?`)
                .run(nomorBukti, jumlah, metode, tglBayar, statusBayar, idPermohonan);
            return {
                idPembayaran: existing.idPembayaran,
                nomorBukti,
                idPermohonan,
                jumlah,
                metode,
                tglBayar,
                statusBayar
            };
        }
        const res = this.db
            .prepare(`INSERT INTO payments (nomor_bukti, id_permohonan, jumlah, metode, tgl_bayar, status_bayar)
         VALUES (?, ?, ?, ?, ?, ?)`)
            .run(nomorBukti, idPermohonan, jumlah, metode, tglBayar, statusBayar);
        return {
            idPembayaran: Number(res.lastInsertRowid),
            nomorBukti,
            idPermohonan,
            jumlah,
            metode,
            tglBayar,
            statusBayar
        };
    }
}
exports.PembayaranEntity = PembayaranEntity;
