import { DatabaseSync } from 'node:sqlite';
import { JenisVisaEntity } from '../entities/JenisVisaEntity';
import type { VisaRequirementRecord, VisaTypeRecord } from '../types/domain';

export interface VisaTypeWithRequirements extends VisaTypeRecord {
  persyaratan: VisaRequirementRecord[];
}

export class KontrolVisa {
  private readonly jenisVisaEntity: JenisVisaEntity;

  constructor(db: DatabaseSync) {
    this.jenisVisaEntity = new JenisVisaEntity(db);
  }

  daftarJenisVisa(): VisaTypeWithRequirements[] {
    const types = this.jenisVisaEntity.daftarSemua();
    return types.map((vt) => ({
      ...vt,
      persyaratan: this.jenisVisaEntity.daftarPersyaratan(vt.idJenis)
    }));
  }

  detailJenisVisa(kodeJenis: string): VisaTypeWithRequirements | null {
    const vt = this.jenisVisaEntity.cariBerdasarkanKode(kodeJenis);
    if (!vt) {
      return null;
    }
    return {
      ...vt,
      persyaratan: this.jenisVisaEntity.daftarPersyaratan(vt.idJenis)
    };
  }
}
