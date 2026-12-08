import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { ApplicationStatus } from '../config/constants';
import type { ApplicationRecord } from '../types/domain';

interface RawApplicationJoinRow {
  id_permohonan: number;
  nomor_permohonan: string;
  id_pemohon: number;
  id_jenis: number;
  nama_sesuai_paspor: string;
  no_paspor: string;
  tgl_lahir: string;
  tgl_berlaku_paspor: string;
  tgl_kedatangan: string;
  tujuan: string;
  alamat_tinggal: string;
  status: ApplicationStatus;
  tgl_pengajuan: string;
  updated_at: string;
  kode_jenis: string;
  nama_jenis: string;
  biaya: number;
  masa_berlaku: number;
  nama_akun_pemohon: string;
  email_pemohon: string;
  kewarganegaraan: string;
}

export interface ApplicationDetailRow extends ApplicationRecord {
  kodeJenis: string;
  namaJenis: string;
  biaya: number;
  masaBerlaku: number;
  namaAkunPemohon: string;
  emailPemohon: string;
  kewarganegaraan: string;
}

export interface CreateApplicationInput {
  idPemohon: number;
  idJenis: number;
  namaSesuaiPaspor: string;
  noPaspor: string;
  tglLahir: string;
  tglBerlakuPaspor: string;
  tglKedatangan: string;
  tujuan: string;
  alamatTinggal: string;
}

export interface UpdateApplicationInput {
  namaSesuaiPaspor: string;
  noPaspor: string;
  tglLahir: string;
  tglBerlakuPaspor: string;
  tglKedatangan: string;
  tujuan: string;
  alamatTinggal: string;
}

export interface OfficerQueueFilter {
  q?: string;
  status?: string;
  kodeJenis?: string;
}

function mapApplicationJoin(row: RawApplicationJoinRow): ApplicationDetailRow {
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

export class PermohonanEntity {
  constructor(private readonly db: DatabaseSync) {}

  private generateUniqueNumber(): string {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const randPart = randomBytes(3).toString('hex').toUpperCase();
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

  buatDraf(input: CreateApplicationInput): { idPermohonan: number; nomorPermohonan: string } {
    const nomorPermohonan = this.generateUniqueNumber();
    const nowIso = new Date().toISOString();

    const result = this.db
      .prepare(
        `INSERT INTO applications (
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
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draf', ?, ?)`
      )
      .run(
        nomorPermohonan,
        input.idPemohon,
        input.idJenis,
        input.namaSesuaiPaspor,
        input.noPaspor,
        input.tglLahir,
        input.tglBerlakuPaspor,
        input.tglKedatangan,
        input.tujuan,
        input.alamatTinggal,
        nowIso,
        nowIso
      );

    return {
      idPermohonan: Number(result.lastInsertRowid),
      nomorPermohonan
    };
  }

  perbaruiData(
    idPermohonan: number,
    idPemohon: number,
    input: UpdateApplicationInput
  ): boolean {
    const nowIso = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE applications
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
           AND status IN ('Draf', 'Perlu Perbaikan')`
      )
      .run(
        input.namaSesuaiPaspor,
        input.noPaspor,
        input.tglLahir,
        input.tglBerlakuPaspor,
        input.tglKedatangan,
        input.tujuan,
        input.alamatTinggal,
        nowIso,
        idPermohonan,
        idPemohon
      );

    return Number(result.changes) > 0;
  }

  ubahStatus(idPermohonan: number, statusBaru: ApplicationStatus): boolean {
    const nowIso = new Date().toISOString();
    const result = this.db
      .prepare(
        `UPDATE applications
         SET status = ?, updated_at = ?
         WHERE id_permohonan = ?`
      )
      .run(statusBaru, nowIso, idPermohonan);
    return Number(result.changes) > 0;
  }

  cariBerdasarkanId(idPermohonan: number): ApplicationDetailRow | undefined {
    const row = this.db
      .prepare(`${BASE_SELECT_SQL} WHERE a.id_permohonan = ?`)
      .get(idPermohonan) as unknown as RawApplicationJoinRow | undefined;
    return row ? mapApplicationJoin(row) : undefined;
  }

  daftarUntukPemohon(idPemohon: number): ApplicationDetailRow[] {
    const rows = this.db
      .prepare(
        `${BASE_SELECT_SQL}
         WHERE a.id_pemohon = ?
         ORDER BY a.updated_at DESC, a.id_permohonan DESC`
      )
      .all(idPemohon) as unknown as RawApplicationJoinRow[];
    return rows.map(mapApplicationJoin);
  }

  cariAntreanPetugas(filter: OfficerQueueFilter = {}): ApplicationDetailRow[] {
    const conditions: string[] = ["a.status <> 'Draf'"];
    const params: Array<string> = [];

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
      conditions.push(
        '(LOWER(a.nomor_permohonan) LIKE ? OR LOWER(a.nama_sesuai_paspor) LIKE ? OR LOWER(a.no_paspor) LIKE ?)'
      );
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

    const rows = this.db.prepare(sql).all(...params) as unknown as RawApplicationJoinRow[];
    return rows.map(mapApplicationJoin);
  }
}
