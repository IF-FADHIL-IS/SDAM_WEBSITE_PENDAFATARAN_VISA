import { DatabaseSync } from 'node:sqlite';
import { NotificationChannel } from '../config/constants';
import { NotificationRecord } from '../types/domain';

interface RawNotificationRow {
  id_notifikasi: number;
  id_pengguna: number;
  id_permohonan: number | null;
  subjek: string;
  pesan: string;
  saluran: NotificationChannel;
  tautan_aksi: string | null;
  sudah_dibaca: number;
  waktu_kirim: string;
}

function mapNotificationRow(row: RawNotificationRow): NotificationRecord {
  return {
    idNotifikasi: row.id_notifikasi,
    idPengguna: row.id_pengguna,
    idPermohonan: row.id_permohonan,
    subjek: row.subjek,
    pesan: row.pesan,
    saluran: row.saluran,
    tautanAksi: row.tautan_aksi,
    sudahDibaca: row.sudah_dibaca === 1,
    waktuKirim: row.waktu_kirim
  };
}

export interface CreateNotificationInput {
  idPengguna: number;
  idPermohonan?: number | null;
  subjek: string;
  pesan: string;
  saluran?: NotificationChannel;
  tautanAksi?: string | null;
}

export class NotifikasiEntity {
  constructor(private readonly db: DatabaseSync) {}

  kirim(input: CreateNotificationInput): number {
    const hasil = this.db
      .prepare(
        `INSERT INTO notifications (
          id_pengguna,
          id_permohonan,
          subjek,
          pesan,
          saluran,
          tautan_aksi,
          waktu_kirim
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.idPengguna,
        input.idPermohonan ?? null,
        input.subjek,
        input.pesan,
        input.saluran ?? 'dashboard',
        input.tautanAksi ?? null,
        new Date().toISOString()
      );

    return Number(hasil.lastInsertRowid);
  }

  findByUser(idPengguna: number): NotificationRecord[] {
    const rows = this.db
      .prepare(
        `SELECT *
         FROM notifications
         WHERE id_pengguna = ?
         ORDER BY waktu_kirim DESC, id_notifikasi DESC`
      )
      .all(idPengguna) as unknown as RawNotificationRow[];

    return rows.map(mapNotificationRow);
  }

  markRead(idNotifikasi: number, idPengguna: number): boolean {
    const hasil = this.db
      .prepare(
        `UPDATE notifications
         SET sudah_dibaca = 1
         WHERE id_notifikasi = ? AND id_pengguna = ?`
      )
      .run(idNotifikasi, idPengguna);

    return Number(hasil.changes) > 0;
  }
}
