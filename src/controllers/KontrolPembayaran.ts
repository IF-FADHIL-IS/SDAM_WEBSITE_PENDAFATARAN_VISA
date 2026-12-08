import { DatabaseSync } from 'node:sqlite';
import type { PaymentStatus } from '../config/constants';
import { PembayaranEntity } from '../entities/PembayaranEntity';
import { PermohonanEntity, type ApplicationDetailRow } from '../entities/PermohonanEntity';
import {
  SupportedLanguage,
  translate,
  translatePaymentMethod,
  translateStatus
} from '../i18n/translations';
import { renderQrSvg } from '../services/QrCodeService';
import type { PaymentRecord } from '../types/domain';
import { KontrolNotifikasi } from './KontrolNotifikasi';

export interface PaymentChannelDetails {
  internalRef: string;
  vaNumber: string;
  vaBankName: string;
  tfBankName: string;
  tfAccountNumber: string;
  tfAccountHolder: string;
  qrPayload: string;
  qrSvg: string;
  deadlineLabel: string;
}

export const METODE_PEMBAYARAN_SIMULASI = [
  'Virtual Account Simulasi',
  'QRIS Simulasi',
  'Transfer Bank Simulasi'
] as const;

export type MetodePembayaranSimulasi = (typeof METODE_PEMBAYARAN_SIMULASI)[number];

export class KontrolPembayaran {
  private readonly permohonanEntity: PermohonanEntity;
  private readonly pembayaranEntity: PembayaranEntity;
  private readonly kontrolNotifikasi: KontrolNotifikasi;

  constructor(private readonly db: DatabaseSync) {
    this.permohonanEntity = new PermohonanEntity(db);
    this.pembayaranEntity = new PembayaranEntity(db);
    this.kontrolNotifikasi = new KontrolNotifikasi(db);
  }

  ambilHalamanPembayaran(
    idPermohonan: number,
    idPemohon: number
  ):
    | {
        status: 'OK';
        permohonan: ApplicationDetailRow;
        pembayaran: PaymentRecord | null;
        metodeTersedia: readonly string[];
        channelDetails: PaymentChannelDetails;
      }
    | { status: 'NOT_FOUND' }
    | { status: 'FORBIDDEN' } {
    const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
    if (!permohonan) {
      return { status: 'NOT_FOUND' };
    }
    if (permohonan.idPemohon !== idPemohon) {
      return { status: 'FORBIDDEN' };
    }
    const pembayaran = this.pembayaranEntity.cariBerdasarkanPermohonan(idPermohonan) ?? null;
    const internalRef = pembayaran?.nomorBukti ?? `INV-${permohonan.nomorPermohonan}`;
    const paddedId = String(permohonan.idPermohonan).padStart(6, '0');
    const vaNumber = `880800${String(permohonan.idPermohonan).padStart(8, '0')}`;
    const tfAccountNumber = `0099-01-${paddedId}-50`;
    const qrPayload = `SDAM-VISA|REF:${internalRef}|APP:${permohonan.nomorPermohonan}|AMT:${permohonan.biaya}`;
    const qrSvg = renderQrSvg(qrPayload, {
      size: 168,
      label: `QR Pembayaran ${internalRef}`
    });
    const baseTime = new Date(permohonan.updatedAt || permohonan.tglPengajuan);
    const deadlineTime = new Date(
      (Number.isNaN(baseTime.getTime()) ? Date.now() : baseTime.getTime()) + 24 * 60 * 60 * 1000
    );

    return {
      status: 'OK',
      permohonan,
      pembayaran,
      metodeTersedia: METODE_PEMBAYARAN_SIMULASI,
      channelDetails: {
        internalRef,
        vaNumber,
        vaBankName: 'Bank Nusantara Virtual',
        tfBankName: 'Bank Nusantara',
        tfAccountNumber,
        tfAccountHolder: 'Portal Layanan Visa Akademik',
        qrPayload,
        qrSvg,
        deadlineLabel: deadlineTime.toISOString().slice(0, 19).replace('T', ' ') + ' UTC'
      }
    };
  }

  prosesSimulasi(
    idPermohonan: number,
    idPemohon: number,
    metode: string,
    simulasiHasil: 'berhasil' | 'gagal',
    lang: SupportedLanguage = 'id'
  ):
    | {
        sukses: true;
        statusBayar: PaymentStatus;
        nomorBukti: string;
        pembayaran: PaymentRecord;
      }
    | { sukses: false; pesan: string; statusCode?: number } {
    const permohonan = this.permohonanEntity.cariBerdasarkanId(idPermohonan);
    if (!permohonan) {
      return { sukses: false, pesan: translate(lang, 'err.notFoundApp'), statusCode: 404 };
    }
    if (permohonan.idPemohon !== idPemohon) {
      return { sukses: false, pesan: translate(lang, 'val.forbiddenPayApp'), statusCode: 403 };
    }

    const existing = this.pembayaranEntity.cariBerdasarkanPermohonan(idPermohonan);
    if (existing && existing.statusBayar === 'Lunas Simulasi') {
      return {
        sukses: false,
        pesan: translate(lang, 'val.alreadyPaidApp'),
        statusCode: 400
      };
    }

    if (permohonan.status !== 'Menunggu Pembayaran') {
      return {
        sukses: false,
        pesan: translate(lang, 'val.payWrongStatus', {
          status: translateStatus(lang, permohonan.status)
        }),
        statusCode: 400
      };
    }

    const metodeBersih = metode.trim();
    if (!METODE_PEMBAYARAN_SIMULASI.includes(metodeBersih as MetodePembayaranSimulasi)) {
      return {
        sukses: false,
        pesan: translate(lang, 'val.payMethodInvalid'),
        statusCode: 400
      };
    }

    const statusBayar: PaymentStatus =
      simulasiHasil === 'berhasil' ? 'Lunas Simulasi' : 'Gagal Simulasi';

    let pembayaran: PaymentRecord;
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      pembayaran = this.pembayaranEntity.simpanAtauPerbarui(
        idPermohonan,
        permohonan.biaya,
        metodeBersih,
        statusBayar
      );

      if (statusBayar === 'Lunas Simulasi') {
        const methodLabel = translatePaymentMethod(lang, metodeBersih);
        this.permohonanEntity.ubahStatus(idPermohonan, 'Menunggu Verifikasi');
        this.kontrolNotifikasi.kirim(
          idPemohon,
          translate(lang, 'notif.payOkSubj', { number: permohonan.nomorPermohonan }),
          translate(lang, 'notif.payOkBody', {
            amount: permohonan.biaya.toLocaleString('id-ID'),
            method: methodLabel,
            receipt: pembayaran.nomorBukti
          }),
          `/pengajuan/${idPermohonan}/bukti-pembayaran`,
          'dashboard',
          idPermohonan
        );
      } else {
        const methodLabel = translatePaymentMethod(lang, metodeBersih);
        this.kontrolNotifikasi.kirim(
          idPemohon,
          translate(lang, 'notif.payFailSubj', { number: permohonan.nomorPermohonan }),
          translate(lang, 'notif.payFailBody', {
            method: methodLabel,
            receipt: pembayaran.nomorBukti
          }),
          `/pengajuan/${idPermohonan}/pembayaran`,
          'dashboard',
          idPermohonan
        );
      }

      this.db.exec('COMMIT;');
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }

    return {
      sukses: true,
      statusBayar,
      nomorBukti: pembayaran.nomorBukti,
      pembayaran
    };
  }
}
