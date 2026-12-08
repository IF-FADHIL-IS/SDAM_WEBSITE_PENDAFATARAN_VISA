import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { VisaRecord } from '../types/domain';

interface RawVisaJoinRow {
  id_visa: number;
  nomor_visa: string;
  id_permohonan: number;
  id_jenis: number;
  tgl_terbit: string;
  masa_berlaku: string;
  kode_qr: string;
  waktu_unduh_pertama: string | null;
  waktu_unduh_terakhir: string | null;
  jumlah_unduh: number;
  nomor_permohonan: string;
  id_pemohon: number;
  nama_sesuai_paspor: string;
  no_paspor: string;
  tgl_lahir: string;
  tgl_kedatangan: string;
  tujuan: string;
  kewarganegaraan: string;
  kode_jenis: string;
  nama_jenis: string;
  status_permohonan: string;
}

export interface VisaDetailRow extends VisaRecord {
  nomorPermohonan: string;
  idPemohon: number;
  namaSesuaiPaspor: string;
  noPaspor: string;
  tglLahir: string;
  tglKedatangan: string;
  tujuan: string;
  kewarganegaraan: string;
  kodeJenis: string;
  namaJenis: string;
  statusPermohonan: string;
}

function mapVisaDetail(row: RawVisaJoinRow): VisaDetailRow {
  return {
    idVisa: row.id_visa,
    nomorVisa: row.nomor_visa,
    idPermohonan: row.id_permohonan,
    idJenis: row.id_jenis,
    tglTerbit: row.tgl_terbit,
    masaBerlaku: row.masa_berlaku,
    kodeQr: row.kode_qr,
    waktuUnduhPertama: row.waktu_unduh_pertama,
    waktuUnduhTerakhir: row.waktu_unduh_terakhir,
    jumlahUnduh: row.jumlah_unduh,
    nomorPermohonan: row.nomor_permohonan,
    idPemohon: row.id_pemohon,
    namaSesuaiPaspor: row.nama_sesuai_paspor,
    noPaspor: row.no_paspor,
    tglLahir: row.tgl_lahir,
    tglKedatangan: row.tgl_kedatangan,
    tujuan: row.tujuan,
    kewarganegaraan: row.kewarganegaraan,
    kodeJenis: row.kode_jenis,
    namaJenis: row.nama_jenis,
    statusPermohonan: row.status_permohonan
  };
}

const BASE_VISA_SQL = `
  SELECT v.*,
         a.nomor_permohonan,
         a.id_pemohon,
         a.nama_sesuai_paspor,
         a.no_paspor,
         a.tgl_lahir,
         a.tgl_kedatangan,
         a.tujuan,
         a.status AS status_permohonan,
         ap.kewarganegaraan,
         vt.kode_jenis,
         vt.nama_jenis
  FROM visas v
  INNER JOIN applications a ON a.id_permohonan = v.id_permohonan
  INNER JOIN applicants ap ON ap.id_pengguna = a.id_pemohon
  INNER JOIN visa_types vt ON vt.id_jenis = v.id_jenis
`;

export class VisaEntity {
  constructor(private readonly db: DatabaseSync) {}

  private generateUniqueVisaNumber(): string {
    const year = new Date().toISOString().slice(0, 4);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const rand = randomBytes(3).toString('hex').toUpperCase();
      const candidate = `EVISA-${year}-${rand}`;
      const existing = this.db
        .prepare('SELECT 1 FROM visas WHERE nomor_visa = ?')
        .get(candidate);
      if (!existing) {
        return candidate;
      }
    }
    throw new Error('Gagal menghasilkan nomor e-Visa simulasi unik.');
  }

  private generateUniqueQrCode(): string {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = `QR-${randomBytes(6).toString('hex').toUpperCase()}`;
      const existing = this.db
        .prepare('SELECT 1 FROM visas WHERE kode_qr = ?')
        .get(candidate);
      if (!existing) {
        return candidate;
      }
    }
    throw new Error('Gagal menghasilkan kode QR verifikasi unik.');
  }

  terbitkanAtauAmbil(idPermohonan: number, idJenis: number, masaBerlakuHari: number): VisaRecord {
    const existing = this.db
      .prepare('SELECT * FROM visas WHERE id_permohonan = ?')
      .get(idPermohonan) as
      | {
          id_visa: number;
          nomor_visa: string;
          id_permohonan: number;
          id_jenis: number;
          tgl_terbit: string;
          masa_berlaku: string;
          kode_qr: string;
          waktu_unduh_pertama: string | null;
          waktu_unduh_terakhir: string | null;
          jumlah_unduh: number;
        }
      | undefined;

    if (existing) {
      return {
        idVisa: existing.id_visa,
        nomorVisa: existing.nomor_visa,
        idPermohonan: existing.id_permohonan,
        idJenis: existing.id_jenis,
        tglTerbit: existing.tgl_terbit,
        masaBerlaku: existing.masa_berlaku,
        kodeQr: existing.kode_qr,
        waktuUnduhPertama: existing.waktu_unduh_pertama,
        waktuUnduhTerakhir: existing.waktu_unduh_terakhir,
        jumlahUnduh: existing.jumlah_unduh
      };
    }

    const now = new Date();
    const tglTerbit = now.toISOString();
    const berlakuDate = new Date(now.getTime() + masaBerlakuHari * 24 * 60 * 60 * 1000);
    const masaBerlaku = berlakuDate.toISOString();
    const nomorVisa = this.generateUniqueVisaNumber();
    const kodeQr = this.generateUniqueQrCode();

    const res = this.db
      .prepare(
        `INSERT INTO visas (nomor_visa, id_permohonan, id_jenis, tgl_terbit, masa_berlaku, kode_qr)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(nomorVisa, idPermohonan, idJenis, tglTerbit, masaBerlaku, kodeQr);

    return {
      idVisa: Number(res.lastInsertRowid),
      nomorVisa,
      idPermohonan,
      idJenis,
      tglTerbit,
      masaBerlaku,
      kodeQr,
      waktuUnduhPertama: null,
      waktuUnduhTerakhir: null,
      jumlahUnduh: 0
    };
  }

  cariBerdasarkanPermohonan(idPermohonan: number): VisaDetailRow | undefined {
    const row = this.db
      .prepare(`${BASE_VISA_SQL} WHERE v.id_permohonan = ?`)
      .get(idPermohonan) as unknown as RawVisaJoinRow | undefined;
    return row ? mapVisaDetail(row) : undefined;
  }

  cariUntukVerifikasiPublik(kodeAtauNomor: string): VisaDetailRow | undefined {
    const key = kodeAtauNomor.trim().toUpperCase();
    if (!key) {
      return undefined;
    }
    const row = this.db
      .prepare(
        `${BASE_VISA_SQL}
         WHERE UPPER(v.kode_qr) = ? OR UPPER(v.nomor_visa) = ?
         LIMIT 1`
      )
      .get(key, key) as unknown as RawVisaJoinRow | undefined;
    return row ? mapVisaDetail(row) : undefined;
  }

  catatUnduhan(idVisa: number): void {
    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE visas
         SET waktu_unduh_pertama = COALESCE(waktu_unduh_pertama, ?),
             waktu_unduh_terakhir = ?,
             jumlah_unduh = jumlah_unduh + 1
         WHERE id_visa = ?`
      )
      .run(nowIso, nowIso, idVisa);
  }
}
