import { DatabaseSync } from 'node:sqlite';
import type { VerificationResult } from '../config/constants';
import type { VerificationRecord } from '../types/domain';

interface RawVerificationJoinRow {
  id_verifikasi: number;
  id_permohonan: number;
  id_petugas: number;
  tgl_verifikasi: string;
  hasil: VerificationResult;
  catatan: string | null;
  nama_petugas: string;
  nip_petugas: string;
}

export interface VerificationDetailRow extends VerificationRecord {
  namaPetugas: string;
  nipPetugas: string;
}

function mapVerification(row: RawVerificationJoinRow): VerificationDetailRow {
  return {
    idVerifikasi: row.id_verifikasi,
    idPermohonan: row.id_permohonan,
    idPetugas: row.id_petugas,
    tglVerifikasi: row.tgl_verifikasi,
    hasil: row.hasil,
    catatan: row.catatan,
    namaPetugas: row.nama_petugas,
    nipPetugas: row.nip_petugas
  };
}

export class VerifikasiEntity {
  constructor(private readonly db: DatabaseSync) {}

  catat(
    idPermohonan: number,
    idPetugas: number,
    hasil: VerificationResult,
    catatan: string | null
  ): number {
    const res = this.db
      .prepare(
        `INSERT INTO verifications (id_permohonan, id_petugas, tgl_verifikasi, hasil, catatan)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(idPermohonan, idPetugas, new Date().toISOString(), hasil, catatan);

    return Number(res.lastInsertRowid);
  }

  daftarUntukPermohonan(idPermohonan: number): VerificationDetailRow[] {
    const rows = this.db
      .prepare(
        `SELECT v.*, u.nama AS nama_petugas, o.nip AS nip_petugas
         FROM verifications v
         INNER JOIN officers o ON o.id_pengguna = v.id_petugas
         INNER JOIN users u ON u.id_pengguna = o.id_pengguna
         WHERE v.id_permohonan = ?
         ORDER BY v.tgl_verifikasi ASC, v.id_verifikasi ASC`
      )
      .all(idPermohonan) as unknown as RawVerificationJoinRow[];

    return rows.map(mapVerification);
  }
}
