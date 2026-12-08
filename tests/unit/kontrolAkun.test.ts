import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { KontrolAkun, InputRegistrasi } from '../../src/controllers/KontrolAkun';
import { KontrolNotifikasi } from '../../src/controllers/KontrolNotifikasi';

function validInput(overrides: Partial<InputRegistrasi> = {}): InputRegistrasi {
  return {
    nama: 'John Michael Smith',
    no_paspor: 'X1234567',
    tgl_lahir: '1995-06-15',
    kewarganegaraan: 'Australia',
    email: 'john.smith@example.com',
    kata_sandi: 'VisaAman123',
    konfirmasi_kata_sandi: 'VisaAman123',
    persetujuan: true,
    ...overrides
  };
}

test('UC-1.1 registrasi valid membuat akun nonaktif dan mengirim notifikasi aktivasi simulasi', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);
  const notifikasi = new KontrolNotifikasi(db);

  const hasil = await akun.registrasi(validInput());
  assert.equal(hasil.sukses, true);
  assert.ok(hasil.idPengguna);
  assert.match(hasil.tokenAktivasi, /^[a-f0-9]{64}$/);

  const pesan = notifikasi.daftarUntukPengguna(hasil.idPengguna);
  assert.equal(pesan.length, 1);
  assert.equal(pesan[0].tautanAksi, `/aktivasi/${hasil.tokenAktivasi}`);

  db.close();
});

test('UC-1.1 menolak nama dengan angka/simbol atau lebih dari 100 karakter', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const namaAngka = await akun.registrasi(validInput({ nama: 'John 123' }));
  assert.equal(namaAngka.sukses, false);

  const namaPanjang = await akun.registrasi(validInput({ nama: 'A'.repeat(101) }));
  assert.equal(namaPanjang.sukses, false);

  db.close();
});

test('UC-1.1 menolak nomor paspor tidak valid (bukan 6-9 alfanumerik)', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const pendek = await akun.registrasi(validInput({ no_paspor: 'AB12' }));
  assert.equal(pendek.sukses, false);

  const simbol = await akun.registrasi(validInput({ no_paspor: 'AB-1234' }));
  assert.equal(simbol.sukses, false);

  db.close();
});

test('UC-1.1 menolak tanggal lahir tidak valid atau di masa depan', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const besok = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  const hasilBesok = await akun.registrasi(validInput({ tgl_lahir: besok }));
  assert.equal(hasilBesok.sukses, false);

  const invalidKalender = await akun.registrasi(validInput({ tgl_lahir: '2000-02-31' }));
  assert.equal(invalidKalender.sukses, false);

  db.close();
});

test('UC-1.1 alt 4b menolak kata sandi lemah, konfirmasi berbeda, dan persetujuan belum dicentang', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const tanpaAngka = await akun.registrasi(
    validInput({ kata_sandi: 'abcdefgh', konfirmasi_kata_sandi: 'abcdefgh' })
  );
  assert.equal(tanpaAngka.sukses, false);

  const tanpaHuruf = await akun.registrasi(
    validInput({ kata_sandi: '12345678', konfirmasi_kata_sandi: '12345678' })
  );
  assert.equal(tanpaHuruf.sukses, false);

  const bedaKonfirmasi = await akun.registrasi(
    validInput({ konfirmasi_kata_sandi: 'Berbeda123' })
  );
  assert.equal(bedaKonfirmasi.sukses, false);

  const belumSetuju = await akun.registrasi(validInput({ persetujuan: false }));
  assert.equal(belumSetuju.sukses, false);

  db.close();
});

test('UC-1.1 alt 4a menolak email duplikat dan nomor paspor duplikat', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const pertama = await akun.registrasi(validInput());
  assert.equal(pertama.sukses, true);

  const dupEmail = await akun.registrasi(validInput({ no_paspor: 'Y7654321' }));
  assert.equal(dupEmail.sukses, false);

  const dupPaspor = await akun.registrasi(validInput({ email: 'lain@example.com' }));
  assert.equal(dupPaspor.sukses, false);

  db.close();
});

test('UC-1.1 alt 6a aktivasi berhasil dengan token valid dan menolak token kadaluarsa atau terpakai', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  const reg1 = await akun.registrasi(validInput());
  assert.equal(reg1.sukses, true);

  const akt1 = akun.aktifkan(reg1.tokenAktivasi.toUpperCase());
  assert.equal(akt1.sukses, true);

  const aktUlang = akun.aktifkan(reg1.tokenAktivasi);
  assert.equal(aktUlang.sukses, false);
  assert.equal(aktUlang.sudahDigunakan, true);
  assert.match(aktUlang.pesan, /sudah digunakan/i);
  assert.match(aktUlang.pesan, /sudah aktif/i);

  const reg2 = await akun.registrasi(
    validInput({ email: 'expired@example.com', no_paspor: 'Z9998887' })
  );
  assert.equal(reg2.sukses, true);

  db.prepare(`
    UPDATE applicants
    SET token_kadaluarsa = ?
    WHERE id_pengguna = ?
  `).run(new Date(Date.now() - 60_000).toISOString(), reg2.idPengguna);

  const aktExpired = akun.aktifkan(reg2.tokenAktivasi);
  assert.equal(aktExpired.sukses, false);

  db.close();
});

test('UC-1.2 alt 4c menolak login akun Pemohon yang belum diaktifkan', async () => {
  const db = createTestDb();
  const akun = new KontrolAkun(db);

  await akun.registrasi(validInput());
  const loginBelumAktif = await akun.login('john.smith@example.com', 'VisaAman123');
  assert.equal(loginBelumAktif.sukses, false);
  assert.match(loginBelumAktif.pesan, /belum aktif/i);

  db.close();
});

test('UC-1.2 alt 4b mengunci akun 15 menit setelah 3 kali gagal login dan membuka lagi setelah masa kunci lewat', async () => {
  const db = createTestDb({ seed: true });
  const akun = new KontrolAkun(db);

  const g1 = await akun.login('petugas1@sdam-visa.local', 'Salah1');
  const g2 = await akun.login('petugas1@sdam-visa.local', 'Salah2');
  const g3 = await akun.login('petugas1@sdam-visa.local', 'Salah3');

  assert.equal(g1.sukses, false);
  assert.equal(g2.sukses, false);
  assert.equal(g3.sukses, false);
  assert.match(g3.pesan, /terkunci/i);

  const saatTerkunci = await akun.login('petugas1@sdam-visa.local', 'Petugas123!');
  assert.equal(saatTerkunci.sukses, false);
  assert.match(saatTerkunci.pesan, /terkunci/i);

  db.prepare(`
    UPDATE users
    SET terkunci_sampai = ?
    WHERE email = ?
  `).run(new Date(Date.now() - 1000).toISOString(), 'petugas1@sdam-visa.local');

  const setelahLewat = await akun.login('petugas1@sdam-visa.local', 'Petugas123!');
  assert.equal(setelahLewat.sukses, true);
  assert.equal(setelahLewat.pengguna.peran, 'PETUGAS');

  db.close();
});
