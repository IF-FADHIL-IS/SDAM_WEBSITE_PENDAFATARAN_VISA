import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';
import { createApp } from '../../src/app';
import { KontrolManajemenAkun, InputAkun } from '../../src/controllers/KontrolManajemenAkun';
import { KontrolAkun } from '../../src/controllers/KontrolAkun';

async function buatAkun(kontrol: KontrolManajemenAkun, data: InputAkun): Promise<number> {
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
  const hasil = await client.postForm('/login', { email, kata_sandi: kataSandi });
  assert.equal(hasil.status, 302);
  assert.equal(hasil.headers.get('location'), tujuan);
}

function idDariLokasi(lokasi: string | null): number {
  const cocok = /\/(\d+)$/.exec(lokasi ?? '');
  assert.ok(cocok, `Lokasi tidak berisi id: ${lokasi}`);
  return Number(cocok[1]);
}

function hitungRelasi(db: ReturnType<typeof createTestDb>, idPemohon: number) {
  const ambil = (sql: string) =>
    (db.prepare(sql).get(idPemohon) as { c: number }).c;
  return {
    aplikasi: ambil('SELECT COUNT(*) AS c FROM applications WHERE id_pemohon = ?'),
    dokumen: ambil(
      'SELECT COUNT(*) AS c FROM documents d INNER JOIN applications a ON a.id_permohonan = d.id_permohonan WHERE a.id_pemohon = ?'
    ),
    pembayaran: ambil(
      'SELECT COUNT(*) AS c FROM payments p INNER JOIN applications a ON a.id_permohonan = p.id_permohonan WHERE a.id_pemohon = ?'
    ),
    verifikasi: ambil(
      'SELECT COUNT(*) AS c FROM verifications v INNER JOIN applications a ON a.id_permohonan = v.id_permohonan WHERE a.id_pemohon = ?'
    ),
    visa: ambil(
      'SELECT COUNT(*) AS c FROM visas v INNER JOIN applications a ON a.id_permohonan = v.id_permohonan WHERE a.id_pemohon = ?'
    ),
    notifikasi: ambil('SELECT COUNT(*) AS c FROM notifications WHERE id_pengguna = ?')
  };
}

test('soft delete: admin memulihkan akun pemohon dan seluruh relasi data tetap utuh', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const adminId = await buatAkun(kontrol, {
    nama: 'Admin Soft Delete',
    email: 'admin.softdelete@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminSoft123'
  });
  const pemohonId = await buatAkun(kontrol, {
    nama: 'Pemohon Relasi',
    email: 'pemohon.relasi@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonRelasi123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'RELASI01',
    tgl_lahir: '1992-02-02'
  });

  const jenis = db.prepare('SELECT id_jenis FROM visa_types ORDER BY id_jenis LIMIT 1').get() as {
    id_jenis: number;
  };
  const syarat = db
    .prepare('SELECT id_syarat FROM visa_requirements WHERE id_jenis = ? ORDER BY id_syarat LIMIT 1')
    .get(jenis.id_jenis) as { id_syarat: number };
  const petugas = db
    .prepare("SELECT id_pengguna FROM users WHERE peran = 'PETUGAS' ORDER BY id_pengguna LIMIT 1")
    .get() as { id_pengguna: number };

  const now = new Date().toISOString();
  const appResult = db.prepare(`
    INSERT INTO applications
      (nomor_permohonan, id_pemohon, id_jenis, nama_sesuai_paspor, no_paspor, tgl_lahir,
       tgl_berlaku_paspor, tgl_kedatangan, tujuan, alamat_tinggal, status, tgl_pengajuan, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'APP-SOFT-001',
    pemohonId,
    jenis.id_jenis,
    'Pemohon Relasi',
    'RELASI01',
    '1992-02-02',
    '2030-01-01',
    '2027-01-10',
    'Wisata',
    'Jakarta',
    'Disetujui',
    now,
    now
  );
  const idPermohonan = Number(appResult.lastInsertRowid);

  db.prepare(`
    INSERT INTO documents
      (id_permohonan, id_syarat, jenis_berkas, nama_file, path_file, mime_type, ukuran, status_berkas, uploaded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    idPermohonan,
    syarat.id_syarat,
    'PASPOR',
    'paspor.jpg',
    'storage/uploads/paspor.jpg',
    'image/jpeg',
    1024,
    'Sesuai',
    now
  );

  db.prepare(`
    INSERT INTO payments (nomor_bukti, id_permohonan, jumlah, metode, tgl_bayar, status_bayar)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('BUKTI-SOFT-001', idPermohonan, 100000, 'Transfer Bank', now, 'Lunas Simulasi');

  db.prepare(`
    INSERT INTO verifications (id_permohonan, id_petugas, tgl_verifikasi, hasil, catatan)
    VALUES (?, ?, ?, ?, ?)
  `).run(idPermohonan, petugas.id_pengguna, now, 'Disetujui', 'Lengkap');

  db.prepare(`
    INSERT INTO visas
      (nomor_visa, id_permohonan, id_jenis, tgl_terbit, masa_berlaku, kode_qr)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('EVISA-SOFT-001', idPermohonan, jenis.id_jenis, now, '2027-01-10', 'QR-SOFT-001');

  db.prepare(`
    INSERT INTO notifications
      (id_pengguna, id_permohonan, subjek, pesan, saluran, tautan_aksi, sudah_dibaca, waktu_kirim)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    pemohonId,
    idPermohonan,
    'Persetujuan',
    'Permohonan disetujui.',
    'dashboard',
    '/pengajuan/' + idPermohonan,
    0,
    now
  );

  const sebelum = hitungRelasi(db, pemohonId);
  assert.deepEqual(sebelum, {
    aplikasi: 1,
    dokumen: 1,
    pembayaran: 1,
    verifikasi: 1,
    visa: 1,
    notifikasi: 1
  });

  const kontrolAkun = new KontrolAkun(db);
  const hapus = kontrol.hapusAkun(pemohonId);
  assert.equal(hapus.sukses, true);
  assert.equal(kontrol.ambilDetail(pemohonId)?.dihapus, true);
  assert.equal(kontrol.ambilDetail(pemohonId)?.aktif, false);
  assert.equal((await kontrolAkun.login('pemohon.relasi@sdam-visa.local', 'PemohonRelasi123')).sukses, false);
  assert.deepEqual(hitungRelasi(db, pemohonId), sebelum);

  const permanenDitolak = kontrol.hapusPermanen(pemohonId);
  assert.equal(permanenDitolak.sukses, false);
  if (!permanenDitolak.sukses) {
    assert.match(permanenDitolak.pesan, /data terkait/i);
  }
  assert.equal(kontrol.ambilDetail(pemohonId)?.dihapus, true);

  const pulih = kontrol.pulihkanAkun(pemohonId);
  assert.equal(pulih.sukses, true);
  assert.equal(kontrol.ambilDetail(pemohonId)?.dihapus, false);
  assert.equal(kontrol.ambilDetail(pemohonId)?.aktif, true);
  assert.equal((await kontrolAkun.login('pemohon.relasi@sdam-visa.local', 'PemohonRelasi123')).sukses, true);
  assert.deepEqual(hitungRelasi(db, pemohonId), sebelum);

  assert.equal(kontrol.ambilDetail(adminId)?.peran, 'ADMIN');

  const integritas = db.prepare('PRAGMA integrity_check').all() as Array<{ integrity_check: string }>;
  assert.equal(integritas[0].integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);

  db.close();
});

test('soft delete: admin dan petugas melihat daftar terhapus, hanya admin dapat memulihkan', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const adminId = await buatAkun(kontrol, {
    nama: 'Admin Daftar',
    email: 'admin.daftar@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminDaftar123'
  });
  const adminDihapusId = await buatAkun(kontrol, {
    nama: 'Admin Cadangan',
    email: 'admin.cadangan@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminCadangan123'
  });
  const petugasId = await buatAkun(kontrol, {
    nama: 'Petugas Daftar',
    email: 'petugas.daftar@sdam-visa.local',
    peran: 'PETUGAS',
    kata_sandi: 'PetugasDaftar123',
    nip: '199001012026011301',
    jabatan: 'Verifikator Daftar'
  });
  const pemohonId = await buatAkun(kontrol, {
    nama: 'Pemohon Daftar',
    email: 'pemohon.daftar@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonDaftar123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'DAFTAR01',
    tgl_lahir: '1993-03-03'
  });

  assert.equal(kontrol.hapusAkun(pemohonId).sukses, true);
  assert.equal(kontrol.hapusAkun(adminDihapusId).sukses, true);

  const app = createApp(db);
  const adminClient = new TestHttpClient(app);
  const petugasClient = new TestHttpClient(app);
  await Promise.all([adminClient.start(), petugasClient.start()]);

  try {
    await login(adminClient, 'admin.daftar@sdam-visa.local', 'AdminDaftar123', '/admin');
    const daftarAdmin = await adminClient.get('/admin/akun/terhapus');
    assert.equal(daftarAdmin.status, 200);
    assert.match(daftarAdmin.body, /Akun Terhapus/);
    assert.ok(daftarAdmin.body.includes('pemohon.daftar@sdam-visa.local'));
    assert.ok(daftarAdmin.body.includes('admin.cadangan@sdam-visa.local'));
    assert.match(daftarAdmin.body, /Pulihkan/);
    assert.match(daftarAdmin.body, /Hapus Permanen/);

    const daftarAktifAdmin = await adminClient.get('/admin/akun?status=DIHAPUS');
    assert.equal(daftarAktifAdmin.status, 200);
    assert.ok(!daftarAktifAdmin.body.includes('pemohon.daftar@sdam-visa.local'));
    assert.ok(!daftarAktifAdmin.body.includes('admin.cadangan@sdam-visa.local'));
    assert.ok(!daftarAktifAdmin.body.includes('value="DIHAPUS"'));

    await login(petugasClient, 'petugas.daftar@sdam-visa.local', 'PetugasDaftar123', '/petugas');
    const daftarPetugas = await petugasClient.get('/petugas/pemohon/terhapus');
    assert.equal(daftarPetugas.status, 200);
    assert.match(daftarPetugas.body, /Akun Pemohon Terhapus/);
    assert.ok(daftarPetugas.body.includes('pemohon.daftar@sdam-visa.local'));
    assert.ok(!daftarPetugas.body.includes('admin.cadangan@sdam-visa.local'));
    assert.ok(!daftarPetugas.body.includes(`/admin/akun/${adminDihapusId}`));
    assert.ok(!daftarPetugas.body.includes('/pulihkan'));
    assert.ok(!daftarPetugas.body.includes(`/petugas/pemohon/${petugasId}`));

    const daftarAktifPetugas = await petugasClient.get('/petugas/pemohon?status=DIHAPUS');
    assert.equal(daftarAktifPetugas.status, 200);
    assert.ok(!daftarAktifPetugas.body.includes('pemohon.daftar@sdam-visa.local'));
    assert.ok(!daftarAktifPetugas.body.includes('value="DIHAPUS"'));

    assert.equal((await petugasClient.get('/admin/akun/terhapus')).status, 403);
    assert.equal((await petugasClient.postForm(`/admin/akun/${adminDihapusId}/pulihkan`, {})).status, 403);
    assert.equal(
      (await petugasClient.postForm(`/admin/akun/${adminDihapusId}/hapus-permanen`, {})).status,
      403
    );

    const pulihRoute = await adminClient.postForm(`/admin/akun/${pemohonId}/pulihkan`, {});
    assert.equal(pulihRoute.status, 302);
    assert.equal(pulihRoute.headers.get('location'), '/admin/akun/terhapus');
    assert.equal(kontrol.ambilDetail(pemohonId)?.dihapus, false);

    const pemohonClient = new TestHttpClient(app);
    await pemohonClient.start();
    try {
      assert.equal((await pemohonClient.postForm('/login', {
        email: 'pemohon.daftar@sdam-visa.local',
        kata_sandi: 'PemohonDaftar123'
      })).status, 302);
      assert.equal((await pemohonClient.get('/admin/akun/terhapus')).status, 403);
      assert.equal((await pemohonClient.get('/petugas/pemohon/terhapus')).status, 403);
      assert.equal(
        (await pemohonClient.postForm(`/admin/akun/${adminDihapusId}/pulihkan`, {})).status,
        403
      );
    } finally {
      await pemohonClient.stop();
    }
  } finally {
    await Promise.all([adminClient.stop(), petugasClient.stop()]);
    db.close();
  }
});

test('soft delete: hapus permanen hanya untuk akun tanpa relasi data', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  await buatAkun(kontrol, {
    nama: 'Admin Permanen',
    email: 'admin.permanen@sdam-visa.local',
    peran: 'ADMIN',
    kata_sandi: 'AdminPermanen123'
  });
  const pemohonBaruId = await buatAkun(kontrol, {
    nama: 'Pemohon Tanpa Relasi',
    email: 'pemohon.tanparelasi@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonTanpa123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'TANPAREL1',
    tgl_lahir: '1994-04-04'
  });

  assert.equal(kontrol.hapusPermanen(pemohonBaruId).sukses, false);
  assert.equal(kontrol.hapusAkun(pemohonBaruId).sukses, true);
  const hasil = kontrol.hapusPermanen(pemohonBaruId);
  assert.equal(hasil.sukses, true);
  assert.equal(kontrol.ambilDetail(pemohonBaruId), null);
  assert.equal(
    db.prepare('SELECT 1 AS ada FROM applicants WHERE id_pengguna = ?').get(pemohonBaruId),
    undefined
  );

  const integritas = db.prepare('PRAGMA integrity_check').all() as Array<{ integrity_check: string }>;
  assert.equal(integritas[0].integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);

  db.close();
});

test('soft delete: akun yang dipulihkan dapat login kembali, yang terhapus tidak', async () => {
  const db = createTestDb({ seed: true });
  const kontrol = new KontrolManajemenAkun(db);
  const kontrolAkun = new KontrolAkun(db);
  const pemohonId = await buatAkun(kontrol, {
    nama: 'Pemohon Login',
    email: 'pemohon.login@sdam-visa.local',
    peran: 'PEMOHON',
    kata_sandi: 'PemohonLogin123',
    kewarganegaraan: 'Indonesia',
    no_paspor: 'LOGIN001',
    tgl_lahir: '1995-05-05'
  });

  assert.equal(kontrol.hapusAkun(pemohonId).sukses, true);
  const saatTerhapus = await kontrolAkun.login('pemohon.login@sdam-visa.local', 'PemohonLogin123');
  assert.equal(saatTerhapus.sukses, false);

  assert.equal(kontrol.pulihkanAkun(pemohonId).sukses, true);
  const setelahPulih = await kontrolAkun.login('pemohon.login@sdam-visa.local', 'PemohonLogin123');
  assert.equal(setelahPulih.sukses, true);
  assert.equal(setelahPulih.pengguna.peran, 'PEMOHON');

  db.close();
});
