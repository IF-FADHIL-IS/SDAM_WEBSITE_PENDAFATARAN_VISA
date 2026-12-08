import { DatabaseSync } from 'node:sqlite';
import type { DocumentStatus } from '../config/constants';
import { BerkasEntity } from '../entities/BerkasEntity';
import { JenisVisaEntity } from '../entities/JenisVisaEntity';
import {
  PermohonanEntity,
  type ApplicationDetailRow,
  type OfficerQueueFilter
} from '../entities/PermohonanEntity';
import { VerifikasiEntity } from '../entities/VerifikasiEntity';
import { VisaEntity } from '../entities/VisaEntity';
import { FileStorageService } from '../services/FileStorageService';
import {
  SupportedLanguage,
  translate,
  translateDocName,
  translateStatus,
  translateVisaName
} from '../i18n/translations';
import { KontrolNotifikasi } from './KontrolNotifikasi';
import { KontrolPermohonan, type DetailPermohonanLengkap } from './KontrolPermohonan';

export type KeputusanVerifikasi = 'Disetujui' | 'Ditolak' | 'Perlu Perbaikan';

export class KontrolVerifikasi {
  private readonly permohonanEntity: PermohonanEntity;
  private readonly berkasEntity: BerkasEntity;
  private readonly jenisVisaEntity: JenisVisaEntity;
  private readonly verifikasiEntity: VerifikasiEntity;
  private readonly visaEntity: VisaEntity;
  private readonly kontrolNotifikasi: KontrolNotifikasi;
  private readonly kontrolPermohonan: KontrolPermohonan;

  constructor(
    private readonly db: DatabaseSync,
    storage: FileStorageService = new FileStorageService()
  ) {
    this.permohonanEntity = new PermohonanEntity(db);
    this.berkasEntity = new BerkasEntity(db);
    this.jenisVisaEntity = new JenisVisaEntity(db);
    this.verifikasiEntity = new VerifikasiEntity(db);
    this.visaEntity = new VisaEntity(db);
    this.kontrolNotifikasi = new KontrolNotifikasi(db);
    this.kontrolPermohonan = new KontrolPermohonan(db, storage);
  }

  daftarAntrean(filter: OfficerQueueFilter = {}): ApplicationDetailRow[] {
    return this.permohonanEntity.cariAntreanPetugas(filter);
  }

  ambilDetail(idPermohonan: number, lang: SupportedLanguage = 'id'): DetailPermohonanLengkap | null {
    return this.kontrolPermohonan.ambilDetailLengkap(idPermohonan, lang);
  }

  periksaBerkas(
    idPermohonan: number,
    idBerkas: number,
    statusBerkas: Extract<DocumentStatus, 'Sesuai' | 'Tidak Sesuai'>,
    lang: SupportedLanguage = 'id'
  ): { sukses: true } | { sukses: false; pesan: string; statusCode?: number } {
    const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
    if (!permohonan) {
      return { sukses: false, pesan: translate(lang, 'err.notFoundApp'), statusCode: 404 };
    }
    if (permohonan.status !== 'Menunggu Verifikasi') {
      return {
        sukses: false,
        pesan: translate(lang, 'val.verifyWrongStatus'),
        statusCode: 400
      };
    }

    const updated = this.berkasEntity.perbaruiStatus(idBerkas, idPermohonan, statusBerkas);
    if (!updated) {
      return { sukses: false, pesan: translate(lang, 'val.docMissingOnApp'), statusCode: 404 };
    }

    return { sukses: true };
  }

  ambilKeputusan(
    idPermohonan: number,
    idPetugas: number,
    hasil: KeputusanVerifikasi,
    catatanRaw: string,
    lang: SupportedLanguage = 'id'
  ):
    | { sukses: true; hasil: KeputusanVerifikasi; nomorVisa?: string }
    | { sukses: false; pesan: string; statusCode?: number } {
    const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
    if (!permohonan) {
      return { sukses: false, pesan: translate(lang, 'err.notFoundApp'), statusCode: 404 };
    }
    if (permohonan.status !== 'Menunggu Verifikasi') {
      return {
        sukses: false,
        pesan: translate(lang, 'val.decisionWrongStatus', {
          status: translateStatus(lang, permohonan.status)
        }),
        statusCode: 400
      };
    }

    const catatan = catatanRaw.trim();
    if ((hasil === 'Ditolak' || hasil === 'Perlu Perbaikan') && catatan.length < 5) {
      return {
        sukses: false,
        pesan: translate(lang, 'val.decisionNoteRequired', {
          result: translateStatus(lang, hasil)
        }),
        statusCode: 400
      };
    }

    if (hasil === 'Disetujui') {
      const syaratWajib = this.jenisVisaEntity
        .daftarPersyaratan(permohonan.idJenis)
        .filter((s) => s.wajib);
      const berkasList = this.berkasEntity.daftarUntukPermohonan(idPermohonan);
      const bySyarat = new Map(berkasList.map((b) => [b.idSyarat, b]));

      for (const s of syaratWajib) {
        const docName = translateDocName(lang, s.kodeDokumen, s.namaDokumen);
        const doc = bySyarat.get(s.idSyarat);
        if (!doc) {
          return {
            sukses: false,
            pesan: translate(lang, 'val.mandatoryDocMissing', { name: docName }),
            statusCode: 400
          };
        }
        if (doc.statusBerkas === 'Tidak Sesuai') {
          return {
            sukses: false,
            pesan: translate(lang, 'val.mandatoryDocInvalid', { name: docName }),
            statusCode: 400
          };
        }
      }
    }

    let nomorVisa: string | undefined;

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.verifikasiEntity.catat(
        idPermohonan,
        idPetugas,
        hasil,
        catatan || null
      );
      this.permohonanEntity.ubahStatus(idPermohonan, hasil);

      if (hasil === 'Disetujui') {
        const visaType = this.jenisVisaEntity.cariBerdasarkanId(permohonan.idJenis);
        const masaBerlakuHari = visaType?.masaBerlaku ?? 60;
        const visa = this.visaEntity.terbitkanAtauAmbil(
          idPermohonan,
          permohonan.idJenis,
          masaBerlakuHari
        );
        nomorVisa = visa.nomorVisa;

        this.kontrolNotifikasi.kirim(
          permohonan.idPemohon,
          translate(lang, 'notif.approvedSubj', { number: permohonan.nomorPermohonan }),
          translate(lang, 'notif.approvedBody', {
            visa: translateVisaName(lang, permohonan.kodeJenis, permohonan.namaJenis),
            number: permohonan.nomorPermohonan,
            evisa: visa.nomorVisa
          }),
          `/evisa/${idPermohonan}`,
          'dashboard',
          idPermohonan
        );
      } else if (hasil === 'Perlu Perbaikan') {
        this.kontrolNotifikasi.kirim(
          permohonan.idPemohon,
          translate(lang, 'notif.revisionSubj', { number: permohonan.nomorPermohonan }),
          translate(lang, 'notif.revisionBody', {
            number: permohonan.nomorPermohonan,
            note: catatan
          }),
          `/pengajuan/${idPermohonan}/berkas`,
          'dashboard',
          idPermohonan
        );
      } else {
        this.kontrolNotifikasi.kirim(
          permohonan.idPemohon,
          translate(lang, 'notif.rejectedSubj', { number: permohonan.nomorPermohonan }),
          translate(lang, 'notif.rejectedBody', {
            number: permohonan.nomorPermohonan,
            note: catatan
          }),
          `/pengajuan/${idPermohonan}`,
          'dashboard',
          idPermohonan
        );
      }

      this.db.exec('COMMIT;');
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }

    return { sukses: true, hasil, nomorVisa };
  }
}
