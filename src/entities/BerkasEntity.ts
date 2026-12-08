import { DatabaseSync } from 'node:sqlite';
import type { DocumentStatus } from '../config/constants';
import type { DocumentRecord } from '../types/domain';

interface RawDocumentJoinRow {
  id_berkas: number;
  id_permohonan: number;
  id_syarat: number;
  jenis_berkas: string;
  nama_file: string;
  path_file: string;
  mime_type: string;
  ukuran: number;
  status_berkas: DocumentStatus;
  uploaded_at: string;
  kode_dokumen: string;
  nama_dokumen: string;
  id_pemohon: number;
}

export interface DocumentDetailRow extends DocumentRecord {
  kodeDokumen: string;
  namaDokumen: string;
  idPemohon: number;
}

export interface SaveDocumentInput {
  idPermohonan: number;
  idSyarat: number;
  jenisBerkas: string;
  namaFile: string;
  pathFile: string;
  mimeType: string;
  ukuran: number;
}

function mapDocument(row: RawDocumentJoinRow): DocumentDetailRow {
  return {
    idBerkas: row.id_berkas,
    idPermohonan: row.id_permohonan,
    idSyarat: row.id_syarat,
    jenisBerkas: row.jenis_berkas,
    namaFile: row.nama_file,
    pathFile: row.path_file,
    mimeType: row.mime_type,
    ukuran: row.ukuran,
    statusBerkas: row.status_berkas,
    uploadedAt: row.uploaded_at,
    kodeDokumen: row.kode_dokumen,
    namaDokumen: row.nama_dokumen,
    idPemohon: row.id_pemohon
  };
}

const BASE_DOC_SQL = `
  SELECT d.*,
         vr.kode_dokumen,
         vr.nama_dokumen,
         a.id_pemohon
  FROM documents d
  INNER JOIN visa_requirements vr ON vr.id_syarat = d.id_syarat
  INNER JOIN applications a ON a.id_permohonan = d.id_permohonan
`;

export class BerkasEntity {
  constructor(private readonly db: DatabaseSync) {}

  simpanAtauGanti(input: SaveDocumentInput): { idBerkas: number; replacedPathFile: string | null } {
    const nowIso = new Date().toISOString();
    const existing = this.db
      .prepare(
        `SELECT id_berkas, path_file
         FROM documents
         WHERE id_permohonan = ? AND id_syarat = ?
         ORDER BY id_berkas DESC
         LIMIT 1`
      )
      .get(input.idPermohonan, input.idSyarat) as
      | { id_berkas: number; path_file: string }
      | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE documents
           SET jenis_berkas = ?,
               nama_file = ?,
               path_file = ?,
               mime_type = ?,
               ukuran = ?,
               status_berkas = 'Terunggah',
               uploaded_at = ?
           WHERE id_berkas = ?`
        )
        .run(
          input.jenisBerkas,
          input.namaFile,
          input.pathFile,
          input.mimeType,
          input.ukuran,
          nowIso,
          existing.id_berkas
        );
      return {
        idBerkas: existing.id_berkas,
        replacedPathFile: existing.path_file
      };
    }

    const result = this.db
      .prepare(
        `INSERT INTO documents (
          id_permohonan,
          id_syarat,
          jenis_berkas,
          nama_file,
          path_file,
          mime_type,
          ukuran,
          status_berkas,
          uploaded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Terunggah', ?)`
      )
      .run(
        input.idPermohonan,
        input.idSyarat,
        input.jenisBerkas,
        input.namaFile,
        input.pathFile,
        input.mimeType,
        input.ukuran,
        nowIso
      );

    return {
      idBerkas: Number(result.lastInsertRowid),
      replacedPathFile: null
    };
  }

  daftarUntukPermohonan(idPermohonan: number): DocumentDetailRow[] {
    const rows = this.db
      .prepare(
        `${BASE_DOC_SQL}
         WHERE d.id_permohonan = ?
         ORDER BY vr.urutan ASC, d.id_berkas ASC`
      )
      .all(idPermohonan) as unknown as RawDocumentJoinRow[];
    return rows.map(mapDocument);
  }

  cariBerdasarkanId(idBerkas: number): DocumentDetailRow | undefined {
    const row = this.db
      .prepare(`${BASE_DOC_SQL} WHERE d.id_berkas = ?`)
      .get(idBerkas) as unknown as RawDocumentJoinRow | undefined;
    return row ? mapDocument(row) : undefined;
  }

  perbaruiStatus(idBerkas: number, idPermohonan: number, statusBerkas: DocumentStatus): boolean {
    const result = this.db
      .prepare(
        `UPDATE documents
         SET status_berkas = ?
         WHERE id_berkas = ? AND id_permohonan = ?`
      )
      .run(statusBerkas, idBerkas, idPermohonan);
    return Number(result.changes) > 0;
  }
}
