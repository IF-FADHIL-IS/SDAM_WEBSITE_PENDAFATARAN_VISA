import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { PasswordService } from '../../src/services/PasswordService';
import { PenggunaEntity } from '../../src/entities/PenggunaEntity';
import { NotifikasiEntity } from '../../src/entities/NotifikasiEntity';
import { KontrolNotifikasi } from '../../src/controllers/KontrolNotifikasi';

test('PasswordService menghasilkan hash bcrypt dan memverifikasi sandi dengan benar', async () => {
  const service = new PasswordService(4);
  const hash = await service.hash('Rahasia123');

  assert.notEqual(hash, 'Rahasia123');
  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(await service.verify('Rahasia123', hash), true);
  assert.equal(await service.verify('Salah123', hash), false);
});

test('PenggunaEntity mengembalikan objek plain JS bukan null-prototype dan mengelola Pemohon/Petugas', () => {
  const db = createTestDb({ seed: true });
  const entity = new PenggunaEntity(db);

  const petugas = entity.cariBerdasarkanEmail('PETUGAS1@SDAM-VISA.LOCAL');
  assert.ok(petugas);
  assert.equal(Object.getPrototypeOf(petugas), Object.prototype);
  assert.equal(petugas.peran, 'PETUGAS');

  const officerDetail = entity.cariPetugasBerdasarkanId(petugas.id_pengguna);
  assert.ok(officerDetail);
  assert.equal(officerDetail.nip, '199001012026011001');

  const idPemohon = entity.buatPemohon(
    {
      nama: 'John Michael Smith',
      email: 'john@example.com',
      kata_sandi: 'hashed',
      kewarganegaraan: 'Australia',
      no_paspor: 'x1234567',
      tgl_lahir: '1995-04-10'
    },
    'hashed-password',
    'a'.repeat(64),
    new Date(Date.now() + 3600_000).toISOString()
  );

  const pemohon = entity.cariPemohonBerdasarkanId(idPemohon);
  assert.ok(pemohon);
  assert.equal(Object.getPrototypeOf(pemohon), Object.prototype);
  assert.equal(pemohon.no_paspor, 'X1234567');
  assert.equal(pemohon.status_aktif, 0);
  assert.equal(pemohon.token_aktivasi, 'a'.repeat(64));

  entity.aktifkanAkun(idPemohon);
  const aktif = entity.cariPemohonBerdasarkanId(idPemohon);
  assert.equal(aktif?.status_aktif, 1);
  assert.equal(aktif?.token_aktivasi, null);

  db.close();
});

test('NotifikasiEntity dan KontrolNotifikasi menyimpan, mengambil objek plain, dan menandai sudah dibaca', () => {
  const db = createTestDb();
  const pengguna = new PenggunaEntity(db);
  const idUser = pengguna.buatPemohon(
    {
      nama: 'Alice Walker',
      email: 'alice@example.com',
      kata_sandi: 'hashed',
      kewarganegaraan: 'Kanada',
      no_paspor: 'AB123456',
      tgl_lahir: '1992-01-15'
    },
    'hashed-password'
  );

  const notifEntity = new NotifikasiEntity(db);
  const kontrol = new KontrolNotifikasi(db);

  const idNotif = kontrol.kirim(
    idUser,
    '[Simulasi] Aktivasi Akun',
    'Klik tautan aktivasi.',
    '/aktivasi/token123',
    'email_simulasi'
  );
  assert.ok(idNotif > 0);

  const list = notifEntity.findByUser(idUser);
  assert.equal(list.length, 1);
  assert.equal(Object.getPrototypeOf(list[0]), Object.prototype);
  assert.equal(list[0].sudahDibaca, false);
  assert.equal(list[0].saluran, 'email_simulasi');

  const ditandai = kontrol.tandaiDibaca(idNotif, idUser);
  assert.equal(ditandai, true);
  assert.equal(notifEntity.findByUser(idUser)[0].sudahDibaca, true);

  db.close();
});
