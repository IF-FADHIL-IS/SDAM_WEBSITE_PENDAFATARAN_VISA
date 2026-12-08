import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';
import { createApp } from '../../src/app';
import { KontrolManajemenAkun } from '../../src/controllers/KontrolManajemenAkun';
import { KontrolAkun } from '../../src/controllers/KontrolAkun';

async function siapkanAdmin(kontrol: KontrolManajemenAkun): Promise<number> {
  const hasil = await kontrol.buatAkun({
    nama: 'Admin Pengujian',
    email: 'admin.uji@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminUji123'
  });
  assert.equal(hasil.sukses, true);
  if (!hasil.sukses) {
    throw new Error(hasil.pesan);
  }
  return hasil.idPengguna;
}

test('manajemen akun: admin dapat membuat akun, melindungi admin terakhir, dan soft delete', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  try {
    const adminId = await siapkanAdmin(kontrol);

    const petugas = await kontrol.buatAkun({
      nama: 'Petugas Pengujian',
      email: 'petugas.uji@sdam-visa.local',
      peran: 'PETUGAS',
      kata_sandi: 'PetugasUji123',
      nip: '199001012026011099',
      jabatan: 'Verifikator Uji'
    });
    assert.equal(petugas.sukses, true);

    const pemohon = await kontrol.buatAkun({
      nama: 'Pemohon Pengujian',
      email: 'pemohon.uji@sdam-visa.local',
      peran: 'PEMOHON',
      kata_sandi: 'PemohonUji123',
      kewarganegaraan: 'Indonesia',
      no_paspor: 'UJI12345',
      tgl_lahir: '1995-05-05'
    });
    assert.equal(pemohon.sukses, true);

    const semua = kontrol.daftarAkun({ peran: 'SEMUA', status: 'SEMUA' });
    assert.ok(semua.total >= 5);

    assert.equal(kontrol.ubahStatus(adminId, false).sukses, false);
    assert.equal(kontrol.hapusAkun(adminId).sukses, false);
    assert.equal(kontrol.ambilDetail(adminId)?.aktif, true);

    if (!petugas.sukses || !pemohon.sukses) {
      throw new Error('Akun uji gagal dibuat');
    }

    assert.equal((await kontrol.ubahAkun(petugas.idPengguna, { nama: 'Diubah' }, { batasPeran: 'PEMOHON' })).sukses, false);
    assert.equal(kontrol.ubahStatus(petugas.idPengguna, false, { batasPeran: 'PEMOHON' }).sukses, false);
    assert.equal(kontrol.hapusAkun(petugas.idPengguna, { batasPeran: 'PEMOHON' }).sukses, false);
    assert.equal(kontrol.ambilDetail(petugas.idPengguna)?.dihapus, false);

    const nonaktif = kontrol.ubahStatus(pemohon.idPengguna, false, { batasPeran: 'PEMOHON' });
    assert.equal(nonaktif.sukses, true);
    const kontrolAkun = new KontrolAkun(db);
    const loginNonaktif = await kontrolAkun.login('pemohon.uji@sdam-visa.local', 'PemohonUji123');
    assert.equal(loginNonaktif.sukses, false);

    assert.equal(kontrol.ubahStatus(pemohon.idPengguna, true, { batasPeran: 'PEMOHON' }).sukses, true);
    const loginAktif = await kontrolAkun.login('pemohon.uji@sdam-visa.local', 'PemohonUji123');
    assert.equal(loginAktif.sukses, true);

    const hapus = kontrol.hapusAkun(petugas.idPengguna);
    assert.equal(hapus.sukses, true);
    const detailPetugas = kontrol.ambilDetail(petugas.idPengguna);
    assert.equal(detailPetugas?.dihapus, true);
    assert.equal(detailPetugas?.aktif, false);
    const loginTerhapus = await kontrolAkun.login('petugas.uji@sdam-visa.local', 'PetugasUji123');
    assert.equal(loginTerhapus.sukses, false);
  } finally {
    db.close();
  }
});

test('manajemen akun: route admin, pembatasan operator, profil pemohon, dan sesi nonaktif', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const adminId = await siapkanAdmin(kontrol);
  const app = createApp(db);
  const adminClient = new TestHttpClient(app);
  await adminClient.start();

  try {
    const loginAdmin = await adminClient.postForm('/login', {
      email: 'admin.uji@sdam-visa.local',
      kata_sandi: 'AdminUji123'
    });
    assert.equal(loginAdmin.status, 302);
    assert.equal(loginAdmin.headers.get('location'), '/admin');

    const daftar = await adminClient.get('/admin/akun');
    assert.equal(daftar.status, 200);
    assert.match(daftar.body, /Manajemen Akun/);
    assert.match(daftar.body, /admin\.uji@sdam-visa\.local/);

    const buatPetugas = await adminClient.postForm('/admin/akun', {
      nama: 'Petugas Route',
      email: 'petugas.route@sdam-visa.local',
      peran: 'PETUGAS',
      kata_sandi: 'PetugasRoute123',
      nip: '199001012026011098',
      jabatan: 'Verifikator Route'
    });
    assert.equal(buatPetugas.status, 302);
    const lokasiPetugas = buatPetugas.headers.get('location') ?? '';
    assert.match(lokasiPetugas, /^\/admin\/akun\/\d+$/);
    const idPetugas = Number(lokasiPetugas.split('/').pop());

    const detailPetugas = await adminClient.get(lokasiPetugas);
    assert.equal(detailPetugas.status, 200);
    assert.match(detailPetugas.body, /petugas\.route@sdam-visa\.local/);

    const nonaktifkanAdmin = await adminClient.postForm(`/admin/akun/${adminId}/status`, {
      aktif: '0'
    });
    assert.equal(nonaktifkanAdmin.status, 302);
    assert.equal(kontrol.ambilDetail(adminId)?.aktif, true);

    const buatPemohon = await adminClient.postForm('/admin/akun', {
      nama: 'Pemohon Route',
      email: 'pemohon.route@sdam-visa.local',
      peran: 'PEMOHON',
      kata_sandi: 'PemohonRoute123',
      kewarganegaraan: 'Indonesia',
      no_paspor: 'ROUTE123',
      tgl_lahir: '1994-04-04'
    });
    assert.equal(buatPemohon.status, 302);
    const lokasiPemohon = buatPemohon.headers.get('location') ?? '';
    const idPemohon = Number(lokasiPemohon.split('/').pop());

    const petugasClient = new TestHttpClient(app);
    await petugasClient.start();
    try {
      const loginPetugas = await petugasClient.postForm('/login', {
        email: 'petugas.route@sdam-visa.local',
        kata_sandi: 'PetugasRoute123'
      });
      assert.equal(loginPetugas.status, 302);
      assert.equal(loginPetugas.headers.get('location'), '/petugas');

      const halamanPemohon = await petugasClient.get('/petugas/pemohon');
      assert.equal(halamanPemohon.status, 200);
      assert.match(halamanPemohon.body, /Data Pemohon/);

      const keAdmin = await petugasClient.get('/admin/akun');
      assert.equal(keAdmin.status, 403);

      const hapusAdmin = await petugasClient.postForm(`/petugas/pemohon/${adminId}/hapus`, {});
      assert.equal(hapusAdmin.status, 302);
      assert.equal(kontrol.ambilDetail(adminId)?.dihapus, false);

      const detailAdminSebagaiPetugas = await petugasClient.get(`/petugas/pemohon/${adminId}`);
      assert.equal(detailAdminSebagaiPetugas.status, 403);

      const buatDenganPeranPalsu = await petugasClient.postForm('/petugas/pemohon', {
        nama: 'Pemohon Dari Operator',
        email: 'operator.buat@sdam-visa.local',
        peran: 'ADMIN',
        kata_sandi: 'OperatorBuat123',
        kewarganegaraan: 'Indonesia',
        no_paspor: 'OPR12345',
        tgl_lahir: '1993-03-03'
      });
      assert.equal(buatDenganPeranPalsu.status, 302);
      const idOperatorBuat = Number(
        (buatDenganPeranPalsu.headers.get('location') ?? '').split('/').pop()
      );
      assert.equal(kontrol.ambilDetail(idOperatorBuat)?.peran, 'PEMOHON');
    } finally {
      await petugasClient.stop();
    }

    const pemohonClient = new TestHttpClient(app);
    await pemohonClient.start();
    try {
      const loginPemohon = await pemohonClient.postForm('/login', {
        email: 'pemohon.route@sdam-visa.local',
        kata_sandi: 'PemohonRoute123'
      });
      assert.equal(loginPemohon.status, 302);
      assert.equal(loginPemohon.headers.get('location'), '/pemohon');

      const profil = await pemohonClient.get('/pemohon/profil');
      assert.equal(profil.status, 200);
      assert.match(profil.body, /Profil Saya/);
      assert.match(profil.body, /pemohon\.route@sdam-visa\.local/);

      const simpanProfil = await pemohonClient.postForm('/pemohon/profil', {
        nama: 'Pemohon Route Diperbarui',
        email: 'pemohon.route@sdam-visa.local',
        kewarganegaraan: 'Indonesia',
        no_paspor: 'ROUTE123',
        tgl_lahir: '1994-04-04'
      });
      assert.equal(simpanProfil.status, 302);
      assert.equal(kontrol.ambilDetail(idPemohon)?.nama, 'Pemohon Route Diperbarui');

      const ubahSandi = await pemohonClient.postForm('/pemohon/profil/password', {
        kata_sandi_saat_ini: 'PemohonRoute123',
        kata_sandi_baru: 'PemohonBaru123',
        konfirmasi_kata_sandi: 'PemohonBaru123'
      });
      assert.equal(ubahSandi.status, 302);

      const nonaktif = await adminClient.postForm(`/admin/akun/${idPemohon}/status`, {
        aktif: '0'
      });
      assert.equal(nonaktif.status, 302);

      const setelahNonaktif = await pemohonClient.get('/pemohon');
      assert.equal(setelahNonaktif.status, 302);
      assert.equal(setelahNonaktif.headers.get('location'), '/login');
    } finally {
      await pemohonClient.stop();
    }

    const aktifkanKembali = await adminClient.postForm(`/admin/akun/${idPemohon}/status`, {
      aktif: '1'
    });
    assert.equal(aktifkanKembali.status, 302);

    const pemohonBaruClient = new TestHttpClient(app);
    await pemohonBaruClient.start();
    try {
      const loginSandiBaru = await pemohonBaruClient.postForm('/login', {
        email: 'pemohon.route@sdam-visa.local',
        kata_sandi: 'PemohonBaru123'
      });
      assert.equal(loginSandiBaru.status, 302);
      assert.equal(loginSandiBaru.headers.get('location'), '/pemohon');
    } finally {
      await pemohonBaruClient.stop();
    }
  } finally {
    await adminClient.stop();
    db.close();
  }
});
