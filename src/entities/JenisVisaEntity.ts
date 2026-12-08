import { DatabaseSync } from 'node:sqlite';
import type { VisaRequirementRecord, VisaTypeRecord } from '../types/domain';

interface RawVisaTypeRow {
  id_jenis: number;
  kode_jenis: string;
  nama_jenis: string;
  biaya: number;
  masa_berlaku: number;
  negara_dikecualikan_json: string;
}

interface RawVisaRequirementRow {
  id_syarat: number;
  id_jenis: number;
  kode_dokumen: string;
  nama_dokumen: string;
  format_diizinkan: string;
  maks_ukuran_byte: number;
  wajib: number;
  urutan: number;
}

function mapVisaType(row: RawVisaTypeRow): VisaTypeRecord {
  let negaraDikecualikan: string[] = [];
  try {
    const parsed = JSON.parse(row.negara_dikecualikan_json);
    if (Array.isArray(parsed)) {
      negaraDikecualikan = parsed.map(String);
    }
  } catch {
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

function mapRequirement(row: RawVisaRequirementRow): VisaRequirementRecord {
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

export class JenisVisaEntity {
  constructor(private readonly db: DatabaseSync) {}

  daftarSemua(): VisaTypeRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM visa_types ORDER BY id_jenis ASC')
      .all() as unknown as RawVisaTypeRow[];
    return rows.map(mapVisaType);
  }

  cariBerdasarkanKode(kodeJenis: string): VisaTypeRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM visa_types WHERE UPPER(kode_jenis) = UPPER(?)')
      .get(kodeJenis.trim()) as unknown as RawVisaTypeRow | undefined;
    return row ? mapVisaType(row) : undefined;
  }

  cariBerdasarkanId(idJenis: number): VisaTypeRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM visa_types WHERE id_jenis = ?')
      .get(idJenis) as unknown as RawVisaTypeRow | undefined;
    return row ? mapVisaType(row) : undefined;
  }

  daftarPersyaratan(idJenis: number): VisaRequirementRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM visa_requirements
         WHERE id_jenis = ?
         ORDER BY urutan ASC, id_syarat ASC`
      )
      .all(idJenis) as unknown as RawVisaRequirementRow[];
    return rows.map(mapRequirement);
  }

  cariSyaratBerdasarkanId(idSyarat: number): VisaRequirementRecord | undefined {
    const row = this.db
      .prepare('SELECT * FROM visa_requirements WHERE id_syarat = ?')
      .get(idSyarat) as unknown as RawVisaRequirementRow | undefined;
    return row ? mapRequirement(row) : undefined;
  }
}
