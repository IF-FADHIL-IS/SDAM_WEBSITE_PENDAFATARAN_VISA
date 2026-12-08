import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { PaymentStatus } from '../config/constants';
import type { PaymentRecord } from '../types/domain';

interface RawPaymentRow {
  id_pembayaran: number;
  nomor_bukti: string;
  id_permohonan: number;
  jumlah: number;
  metode: string;
  tgl_bayar: string;
  status_bayar: PaymentStatus;
}

function mapPayment(row: RawPaymentRow): PaymentRecord {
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

export class PembayaranEntity {
  constructor(private readonly db: DatabaseSync) {}

  private generateReceiptNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const rand = randomBytes(3).toString('hex').toUpperCase();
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

  cariBerdasarkanPermohonan(idPermohonan: number): PaymentRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM payments WHERE id_permohonan = ?')
      .get(idPermohonan) as unknown as RawPaymentRow | undefined;
    return row ? mapPayment(row) : undefined;
  }

  simpanAtauPerbarui(
    idPermohonan: number,
    jumlah: number,
    metode: string,
    statusBayar: PaymentStatus
  ): PaymentRecord {
    const nomorBukti = this.generateReceiptNumber();
    const tglBayar = new Date().toISOString();

    const existing = this.cariBerdasarkanPermohonan(idPermohonan);
    if (existing) {
      this.db
        .prepare(
          `UPDATE payments
           SET nomor_bukti = ?,
               jumlah = ?,
               metode = ?,
               tgl_bayar = ?,
               status_bayar = ?
           WHERE id_permohonan = ?`
        )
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
      .prepare(
        `INSERT INTO payments (nomor_bukti, id_permohonan, jumlah, metode, tgl_bayar, status_bayar)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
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
