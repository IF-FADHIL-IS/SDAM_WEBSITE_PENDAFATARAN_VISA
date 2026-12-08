
import { DatabaseSync } from 'node:sqlite';
import { NotificationChannel } from '../config/constants';
import { NotifikasiEntity } from '../entities/NotifikasiEntity';
import { NotificationRecord } from '../types/domain';

export class KontrolNotifikasi {
  private readonly notifikasiEntity: NotifikasiEntity;

  constructor(private readonly db: DatabaseSync) {
    this.notifikasiEntity = new NotifikasiEntity(db);
  }

  kirim(
    idPengguna: number,
    subjek: string,
    pesan: string,
    tautanAksi: string | null = null,
    saluran: NotificationChannel = 'dashboard',
    idPermohonan: number | null = null
  ): number {
    return this.notifikasiEntity.kirim({
      idPengguna,
      idPermohonan,
      subjek,
      pesan,
      saluran,
      tautanAksi
    });
  }

  daftarUntukPengguna(idPengguna: number): NotificationRecord[] {
    return this.notifikasiEntity.findByUser(idPengguna);
  }

  tandaiDibaca(idNotifikasi: number, idPengguna: number): boolean {
    return this.notifikasiEntity.markRead(idNotifikasi, idPengguna);
  }

  apakahPemohonAktif(idPengguna: number): boolean {
    const row = this.db
      .prepare('SELECT status_aktif FROM applicants WHERE id_pengguna = ?')
      .get(idPengguna) as { status_aktif?: number } | undefined;
    return row?.status_aktif === 1;
  }
}
