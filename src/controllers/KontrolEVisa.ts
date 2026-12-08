import { DatabaseSync } from 'node:sqlite';
import { VisaEntity, type VisaDetailRow } from '../entities/VisaEntity';
import { SupportedLanguage, translate, translateVisaName } from '../i18n/translations';
import { generateEVisaPdf } from '../services/PdfService';
import { renderQrSvg } from '../services/QrCodeService';

export interface EVisaViewModel {
  visa: VisaDetailRow;
  qrSvg: string;
  urlVerifikasi: string;
}

export class KontrolEVisa {
  private readonly visaEntity: VisaEntity;

  constructor(db: DatabaseSync) {
    this.visaEntity = new VisaEntity(db);
  }

  ambilUntukPemohon(
    idPermohonan: number,
    idPemohon: number,
    lang: SupportedLanguage = 'id'
  ):
    | { status: 'OK'; data: EVisaViewModel }
    | { status: 'NOT_FOUND' }
    | { status: 'FORBIDDEN' } {
    const visa = this.visaEntity.cariBerdasarkanPermohonan(idPermohonan);
    if (!visa) {
      return { status: 'NOT_FOUND' };
    }
    if (visa.idPemohon !== idPemohon) {
      return { status: 'FORBIDDEN' };
    }
    const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
    const qrSvg = renderQrSvg(urlVerifikasi, {
      size: 180,
      label: translate(lang, 'evisa.qrAriaLabel', { visa: visa.nomorVisa })
    });
    return {
      status: 'OK',
      data: { visa, qrSvg, urlVerifikasi }
    };
  }

  unduhPdf(
    idPermohonan: number,
    userId: number,
    userRole: 'PEMOHON' | 'PETUGAS' | 'ADMIN',
    lang: SupportedLanguage = 'id'
  ):
    | { status: 'OK'; pdfBuffer: Buffer; filename: string }
    | { status: 'NOT_FOUND' }
    | { status: 'FORBIDDEN' } {
    const visa = this.visaEntity.cariBerdasarkanPermohonan(idPermohonan);
    if (!visa) {
      return { status: 'NOT_FOUND' };
    }
    if (userRole === 'PEMOHON' && visa.idPemohon !== userId) {
      return { status: 'FORBIDDEN' };
    }

    this.visaEntity.catatUnduhan(visa.idVisa);

    const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
    const pdfBuffer = generateEVisaPdf({
      nomorVisa: visa.nomorVisa,
      nomorPermohonan: visa.nomorPermohonan,
      namaJenisVisa: translateVisaName(lang, visa.kodeJenis, visa.namaJenis),
      kodeJenisVisa: visa.kodeJenis,
      namaSesuaiPaspor: visa.namaSesuaiPaspor,
      noPaspor: visa.noPaspor,
      kewarganegaraan: visa.kewarganegaraan,
      tglLahir: visa.tglLahir,
      tglKedatangan: visa.tglKedatangan,
      tujuan: visa.tujuan,
      tglTerbit: visa.tglTerbit.slice(0, 10),
      masaBerlakuHingga: visa.masaBerlaku.slice(0, 10),
      kodeQr: visa.kodeQr,
      urlVerifikasi
    });

    return {
      status: 'OK',
      pdfBuffer,
      filename: `${visa.nomorVisa}-SIMULASI.pdf`
    };
  }

  verifikasiPublik(
    kodeAtauNomor: string,
    lang: SupportedLanguage = 'id'
  ):
    | { valid: true; data: VisaDetailRow; qrSvg: string; urlVerifikasi: string }
    | { valid: false; kodeDicari: string } {
    const query = kodeAtauNomor.trim();
    if (!query) {
      return { valid: false, kodeDicari: '' };
    }
    const visa = this.visaEntity.cariUntukVerifikasiPublik(query);
    if (!visa || visa.statusPermohonan !== 'Disetujui') {
      return { valid: false, kodeDicari: query };
    }
    const urlVerifikasi = `/verifikasi-evisa/${visa.kodeQr}`;
    const qrSvg = renderQrSvg(urlVerifikasi, {
      size: 160,
      label: translate(lang, 'evisa.qrAriaLabel', { visa: visa.nomorVisa })
    });
    return {
      valid: true,
      data: visa,
      qrSvg,
      urlVerifikasi
    };
  }
}
