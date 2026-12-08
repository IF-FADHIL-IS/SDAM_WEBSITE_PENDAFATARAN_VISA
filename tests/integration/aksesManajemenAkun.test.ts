import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';
import { createApp } from '../../src/app';
import { KontrolManajemenAkun, InputAkun } from '../../src/controllers/KontrolManajemenAkun';

const FOOTER =
  'Portal Layanan Visa Indonesia — Sistem demonstrasi akademik, bukan layanan resmi Direktorat Jenderal Imigrasi.';

async function buatAkun(
  kontrol: KontrolManajemenAkun,
  data: InputAkun
): Promise<number> {
  const hasil = await kontrol.buatAkun(data);
  assert.equal(hasil.sukses, true);
  if (!hasil.sukses) {
    throw new Error(hasil.pesan);
  }
  return hasil.idPengguna;
}

async function login(
  client: TestHttpClient,
  email: string,
  kataSandi: string,
  tujuan: string
): Promise<void> {
  const hasil = await client.postForm('/login', {
    email,
    kata_sandi: kataSandi
  });
  assert.equal(hasil.status, 302);
  assert.equal(hasil.headers.get('location'), tujuan);
}

function idDariLokasi(lokasi: string | null): number {
  const cocok = /\/(\d+)$/.exec(lokasi ?? '');
  assert.ok(cocok, `Lokasi tidak berisi id: ${lokasi}`);
  return Number(cocok[1]);
}

test('akses: URL langsung dan API menolak lintas peran serta menu/footer sesuai', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const adminId = await buatAkun(kontrol, {
    nama: 'Admin Akses',
    email: 'admin.akses@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminAkses123'
  });
  const petugasId = await buatAkun(kontrol, {
    nama: 'Petugas Akses',
    email: 'petugas.akses@sdam-visa.local',
    peran: 'PETUGAS',
    kata_sandi: 'PetugasAkses123',
    nip: '199001012026011201',
    jabatan: 'Verifikator Akses'
  });
  const pemohonId = await buatAkun(kontrol, {
    nama: 'Pemohon Akses',
    email: 'pemohon.akses@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonAkses123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'AKSES001',
    tgl_lahir: '1990-01-01'
  });
  const pemohonLainId = await buatAkun(kontrol, {
    nama: 'Pemohon Lain',
    email: 'pemohon.lain@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonLain123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'AKSES002',
    tgl_lahir: '1991-02-02'
  });

  const app = createApp(db);
  const tamu = new TestHttpClient(app);
  const petugas = new TestHttpClient(app);
  const pemohon = new TestHttpClient(app);
  const admin = new TestHttpClient(app);
  await Promise.all([tamu.start(), petugas.start(), pemohon.start(), admin.start()]);

  try {
    for (const jalur of ['/admin/akun', '/petugas/pemohon', '/pemohon/profil']) {
      const hasil = await tamu.get(jalur);
      assert.equal(hasil.status, 302);
      assert.equal(hasil.headers.get('location'), '/login');
    }

    await login(petugas, 'petugas.akses@sdam-visa.local', 'PetugasAkses123', '/petugas');
    assert.equal((await petugas.get('/admin/akun')).status, 403);
    assert.equal((await petugas.get('/admin/akun/baru')).status, 403);
    assert.equal((await petugas.get(`/admin/akun/${adminId}`)).status, 403);
    assert.equal((await petugas.get('/pemohon/profil')).status, 403);
    assert.equal((await petugas.get(`/petugas/pemohon/${adminId}`)).status, 403);
    assert.equal((await petugas.get(`/petugas/pemohon/${petugasId}`)).status, 403);
    assert.equal((await petugas.get(`/petugas/pemohon/${pemohonId}`)).status, 200);

    const apiPetugas = await petugas.postForm(
      '/admin/akun',
      {
        nama: 'Percobaan',
        email: 'percobaan@sdam-visa.local',
        peran: 'ADMIN',
        kata_sandi: 'Percobaan123'
      },
      { Accept: 'application/json' }
    );
    assert.equal(apiPetugas.status, 403);
    assert.equal(JSON.parse(apiPetugas.body).sukses, false);

    await login(pemohon, 'pemohon.akses@sdam-visa.local', 'PemohonAkses123', '/pemohon');
    assert.equal((await pemohon.get('/admin/akun')).status, 403);
    assert.equal((await pemohon.get('/petugas/pemohon')).status, 403);
    assert.equal((await pemohon.get(`/petugas/pemohon/${pemohonLainId}`)).status, 403);
    const nonaktifkanLain = await pemohon.postForm(
      `/admin/akun/${pemohonLainId}/status`,
      { aktif: '0' }
    );
    assert.equal(nonaktifkanLain.status, 403);
    assert.equal(kontrol.ambilDetail(pemohonLainId)?.aktif, true);

    const profil = await pemohon.get('/pemohon/profil');
    assert.equal(profil.status, 200);
    assert.match(profil.body, /Profil Saya/);
    assert.match(profil.body, /pemohon\.akses@sdam-visa\.local/);
    assert.ok(!profil.body.includes('pemohon.lain@sdam-visa.local'));
    assert.ok(!profil.body.includes('href="/admin/akun"'));
    assert.ok(!profil.body.includes('href="/petugas/pemohon"'));
    assert.ok(profil.body.includes(FOOTER));

    await login(admin, 'admin.akses@sdam-visa.local', 'AdminAkses123', '/admin');
    const daftar = await admin.get('/admin/akun');
    assert.equal(daftar.status, 200);
    assert.match(daftar.body, /Manajemen Akun/);
    assert.ok(daftar.body.includes('admin.akses@sdam-visa.local'));
    assert.ok(daftar.body.includes('petugas.akses@sdam-visa.local'));
    assert.ok(daftar.body.includes('pemohon.akses@sdam-visa.local'));
    assert.ok(daftar.body.includes(FOOTER));
    assert.equal((await admin.get('/petugas/pemohon')).status, 403);
    assert.equal((await admin.get('/pemohon/profil')).status, 403);

    const pemohonList = await petugas.get('/petugas/pemohon');
    assert.equal(pemohonList.status, 200);
    assert.match(pemohonList.body, /Data Pemohon/);
    assert.ok(!pemohonList.body.includes('href="/admin/akun"'));
    assert.ok(pemohonList.body.includes(FOOTER));
  } finally {
    await Promise.all([tamu.stop(), petugas.stop(), pemohon.stop(), admin.stop()]);
    db.close();
  }
});

test('akses: pemohon hanya mengubah profil dan kata sandi miliknya sendiri', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const pemohonAId = await buatAkun(kontrol, {
    nama: 'Pemohon A',
    email: 'pemohon.a@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonA123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'MILIK001',
    tgl_lahir: '1990-01-01'
  });
  const pemohonBId = await buatAkun(kontrol, {
    nama: 'Pemohon B',
    email: 'pemohon.b@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonB123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'MILIK002',
    tgl_lahir: '1991-02-02'
  });

  const app = createApp(db);
  const clientA = new TestHttpClient(app);
  await clientA.start();
  try {
    await login(clientA, 'pemohon.a@sdam-visa.local', 'PemohonA123', '/pemohon');

    const ubah = await clientA.postForm('/pemohon/profil', {
      id_pengguna: String(pemohonBId),
      nama: 'Pemohon A Diubah',
      email: 'pemohon.a@sdam-visa.local',
      peran: 'ADMIN',
      kewarganegaraan: 'Indonesia',
      no_paspor: 'MILIK001',
      tgl_lahir: '1990-01-01'
    });
    assert.equal(ubah.status, 302);
    assert.equal(kontrol.ambilDetail(pemohonAId)?.nama, 'Pemohon A Diubah');
    assert.equal(kontrol.ambilDetail(pemohonAId)?.peran, 'PEMOHON');
    assert.equal(kontrol.ambilDetail(pemohonBId)?.nama, 'Pemohon B');
    assert.equal(kontrol.ambilDetail(pemohonBId)?.email, 'pemohon.b@sdam-visa.local');

    const ubahSandi = await clientA.postForm('/pemohon/profil/password', {
      kata_sandi_saat_ini: 'PemohonA123',
      kata_sandi_baru: 'PemohonABaru123',
      konfirmasi_kata_sandi: 'PemohonABaru123'
    });
    assert.equal(ubahSandi.status, 302);

    const clientB = new TestHttpClient(app);
    await clientB.start();
    try {
      await login(clientB, 'pemohon.b@sdam-visa.local', 'PemohonB123', '/pemohon');
      assert.equal((await clientB.get('/pemohon/profil')).status, 200);
    } finally {
      await clientB.stop();
    }

    const cobaUbahB = await clientA.postForm(`/admin/akun/${pemohonBId}`, {
      nama: 'Dibajak',
      email: 'pemohon.b@sdam-visa.local'
    });
    assert.equal(cobaUbahB.status, 403);
    assert.equal(kontrol.ambilDetail(pemohonBId)?.nama, 'Pemohon B');
  } finally {
    await clientA.stop();
    db.close();
  }
});

test('validasi: peran akun tidak valid ditolak tanpa membuat baris users', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  try {
    const hasil = await kontrol.buatAkun({
      nama: 'Peran Palsu',
      email: 'peran.palsu@sdam-visa.local',
      peran: 'SUPERADMIN',
      kata_sandi: 'PeranPalsu123'
    });
    assert.equal(hasil.sukses, false);
    const baris = db.prepare('SELECT 1 AS ada FROM users WHERE LOWER(email) = ?')
      .get('peran.palsu@sdam-visa.local');
    assert.equal(baris, undefined);
  } finally {
    db.close();
  }
});

test('admin: lindungi admin aktif terakhir, kelola status, edit, dan soft delete aman', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const admin1Id = await buatAkun(kontrol, {
    nama: 'Admin Satu',
    email: 'admin.satu@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminSatu123'
  });

  const app = createApp(db);
  const admin1 = new TestHttpClient(app);
  await admin1.start();
  try {
    await login(admin1, 'admin.satu@sdam-visa.local', 'AdminSatu123', '/admin');

    assert.equal(
      (await admin1.postForm(`/admin/akun/${admin1Id}/status`, { aktif: '0' })).status,
      302
    );
    assert.equal(kontrol.ambilDetail(admin1Id)?.aktif, true);
    assert.equal(
      (await admin1.postForm(`/admin/akun/${admin1Id}/hapus`, {})).status,
      302
    );
    assert.equal(kontrol.ambilDetail(admin1Id)?.dihapus, false);

    const buatAdmin2 = await admin1.postForm('/admin/akun', {
      nama: 'Admin Dua',
      email: 'admin.dua@sdam-visa.local',
      peran: 'ADMIN',
      kata_sandi: 'AdminDua123'
    });
    assert.equal(buatAdmin2.status, 302);
    const admin2Id = idDariLokasi(buatAdmin2.headers.get('location'));

    const nonaktifkanAdmin1 = await admin1.postForm(`/admin/akun/${admin1Id}/status`, {
      aktif: '0'
    });
    assert.equal(nonaktifkanAdmin1.status, 302);
    assert.equal(kontrol.ambilDetail(admin1Id)?.aktif, false);
    const sesiAdminNonaktif = await admin1.get('/admin/akun');
    assert.equal(sesiAdminNonaktif.status, 302);
    assert.equal(sesiAdminNonaktif.headers.get('location'), '/login');

    const admin2 = new TestHttpClient(app);
    await admin2.start();
    try {
      await login(admin2, 'admin.dua@sdam-visa.local', 'AdminDua123', '/admin');
      assert.equal(
        (await admin2.postForm(`/admin/akun/${admin2Id}/status`, { aktif: '0' })).status,
        302
      );
      assert.equal(kontrol.ambilDetail(admin2Id)?.aktif, true);
      assert.equal(
        (await admin2.postForm(`/admin/akun/${admin2Id}/hapus`, {})).status,
        302
      );
      assert.equal(kontrol.ambilDetail(admin2Id)?.dihapus, false);

      const buatPetugas = await admin2.postForm('/admin/akun', {
        nama: 'Petugas Kelola',
        email: 'petugas.kelola@sdam-visa.local',
        peran: 'PETUGAS',
        kata_sandi: 'PetugasKelola123',
        nip: '199001012026011202',
        jabatan: 'Verifikator Kelola'
      });
      assert.equal(buatPetugas.status, 302);
      const petugasId = idDariLokasi(buatPetugas.headers.get('location'));

      const editPetugas = await admin2.postForm(`/admin/akun/${petugasId}`, {
        nama: 'Petugas Kelola Diubah',
        email: 'petugas.kelola@sdam-visa.local',
        peran: 'ADMIN',
        nip: '199001012026011202',
        jabatan: 'Verifikator Madya'
      });
      assert.equal(editPetugas.status, 302);
      assert.equal(kontrol.ambilDetail(petugasId)?.nama, 'Petugas Kelola Diubah');
      assert.equal(kontrol.ambilDetail(petugasId)?.peran, 'PETUGAS');
      assert.equal(kontrol.ambilDetail(petugasId)?.jabatan, 'Verifikator Madya');

      const nonaktif = await admin2.postForm(`/admin/akun/${petugasId}/status`, {
        aktif: '0'
      });
      assert.equal(nonaktif.status, 302);
      assert.equal(kontrol.ambilDetail(petugasId)?.aktif, false);

      const petugasClient = new TestHttpClient(app);
      await petugasClient.start();
      try {
        const loginNonaktif = await petugasClient.postForm('/login', {
          email: 'petugas.kelola@sdam-visa.local',
          kata_sandi: 'PetugasKelola123'
        });
        assert.equal(loginNonaktif.status, 401);
      } finally {
        await petugasClient.stop();
      }

      assert.equal(
        (await admin2.postForm(`/admin/akun/${petugasId}/status`, { aktif: '1' })).status,
        302
      );
      assert.equal(kontrol.ambilDetail(petugasId)?.aktif, true);

      assert.equal(
        (await admin2.postForm(`/admin/akun/${petugasId}/hapus`, {})).status,
        302
      );
      assert.equal(kontrol.ambilDetail(petugasId)?.dihapus, true);
      const barisPetugas = db.prepare('SELECT 1 AS ada FROM officers WHERE id_pengguna = ?')
        .get(petugasId) as { ada: number };
      assert.equal(barisPetugas.ada, 1);

      const editSetelahHapus = await admin2.postForm(`/admin/akun/${petugasId}`, {
        nama: 'Tidak Boleh',
        email: 'petugas.kelola@sdam-visa.local',
        nip: '199001012026011202',
        jabatan: 'Tidak Boleh'
      });
      assert.equal(editSetelahHapus.status, 302);
      assert.equal(kontrol.ambilDetail(petugasId)?.nama, 'Petugas Kelola Diubah');
    } finally {
      await admin2.stop();
    }
  } finally {
    await admin1.stop();
    db.close();
  }
});
