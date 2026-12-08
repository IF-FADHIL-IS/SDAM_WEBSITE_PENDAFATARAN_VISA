import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDb } from '../helpers/testDb';
import { TestHttpClient } from '../helpers/httpClient';
import { createApp } from '../../src/app';

test('GET /registrasi menampilkan form I-1 dan GET /login menampilkan form I-2', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    const regPage = await client.get('/registrasi');
    assert.equal(regPage.status, 200);
    assert.match(regPage.body, /action="\/registrasi"/);
    assert.match(regPage.body, /name="no_paspor"/);
    assert.doesNotMatch(regPage.body, /PROTOTIPE|MODUL 1\.0|UC-1\.1|UC-1\.2|\(O-4\)|\(P-0/i);

    const loginPage = await client.get('/login');
    assert.equal(loginPage.status, 200);
    assert.match(loginPage.body, /action="\/login"/);
    assert.match(loginPage.body, /href="\/registrasi"/);
    assert.doesNotMatch(loginPage.body, /PROTOTIPE|MODUL 1\.0|UC-1\.1|UC-1\.2|\(P-0/i);
  } finally {
    await client.stop();
    db.close();
  }
});

test('UC-1.1 alur penuh registrasi -> panel simulasi O-4 -> aktivasi -> login Pemohon -> logout', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    const regInvalid = await client.postForm('/registrasi', {
      nama: 'John Michael Smith',
      no_paspor: 'X1234567',
      tgl_lahir: '1995-04-10',
      kewarganegaraan: 'Australia',
      email: 'john@example.com',
      kata_sandi: 'lemah',
      konfirmasi_kata_sandi: 'lemah',
      persetujuan: 'on'
    });
    assert.equal(regInvalid.status, 400);
    assert.match(regInvalid.body, /8 hingga 50 karakter/i);

    const regValid = await client.postForm('/registrasi', {
      nama: 'John Michael Smith',
      no_paspor: 'X1234567',
      tgl_lahir: '1995-04-10',
      kewarganegaraan: 'Australia',
      email: 'john@example.com',
      kata_sandi: 'VisaAman123',
      konfirmasi_kata_sandi: 'VisaAman123',
      persetujuan: 'on'
    });
    assert.equal(regValid.status, 302);
    assert.equal(regValid.headers.get('location'), '/simulasi-kotak-pesan');

    const inbox = await client.get('/simulasi-kotak-pesan');
    assert.equal(inbox.status, 200);
    const tokenMatch = inbox.body.match(/\/aktivasi\/([a-f0-9]{64})/i);
    assert.ok(tokenMatch, 'Tautan aktivasi harus tampil di panel O-4');

    const loginBelumAktif = await client.postForm('/login', {
      email: 'john@example.com',
      kata_sandi: 'VisaAman123'
    });
    assert.equal(loginBelumAktif.status, 401);
    assert.match(loginBelumAktif.body, /belum aktif/i);

    const headPrefetch = await client.head(`/aktivasi/${tokenMatch[1]}`);
    assert.equal(headPrefetch.status, 200);

    const aktivasi = await client.get(`/aktivasi/${tokenMatch[1]}`);
    assert.equal(aktivasi.status, 200);
    assert.match(aktivasi.body, /berhasil diaktifkan/i);
    assert.doesNotMatch(aktivasi.body, /Daftar Akun Baru/i);
    const aksiAktivasi = aktivasi.body.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1] ?? '';
    assert.doesNotMatch(aksiAktivasi, /href="\/registrasi"/i);

    const aktivasiUlang = await client.get(`/aktivasi/${tokenMatch[1]}`);
    assert.equal(aktivasiUlang.status, 400);
    assert.match(aktivasiUlang.body, /sudah digunakan/i);
    assert.match(aktivasiUlang.body, /sudah aktif/i);
    assert.doesNotMatch(aktivasiUlang.body, /Daftar Akun Baru/i);
    const aksiUlang = aktivasiUlang.body.match(/<div class="actions">([\s\S]*?)<\/div>/)?.[1] ?? '';
    assert.doesNotMatch(aksiUlang, /href="\/registrasi"/i);

    const loginSukses = await client.postForm('/login', {
      email: 'john@example.com',
      kata_sandi: 'VisaAman123'
    });
    assert.equal(loginSukses.status, 302);
    assert.equal(loginSukses.headers.get('location'), '/pemohon');

    const halPemohon = await client.get('/pemohon');
    assert.equal(halPemohon.status, 200);
    assert.doesNotMatch(halPemohon.body, /PROTOTIPE|MODUL 1\.0|express-session|\(O-4\)/i);

    const halNotif = await client.get('/notifikasi');
    assert.equal(halNotif.status, 200);
    assert.match(halNotif.body, /Aktivasi Akun Pemohon/i);
    assert.doesNotMatch(halNotif.body, /Aktivasi Akun Sekarang/);
    assert.match(halNotif.body, /sudah aktif/i);
    const notifFormMatch = halNotif.body.match(/action="\/notifikasi\/(\d+)\/dibaca"/);
    assert.ok(notifFormMatch, 'Tombol Tandai Sudah Dibaca harus tersedia');

    const tandaiBaca = await client.postForm(`/notifikasi/${notifFormMatch[1]}/dibaca`, {});
    assert.equal(tandaiBaca.status, 302);
    assert.equal(tandaiBaca.headers.get('location'), '/notifikasi');

    const halNotifSesudah = await client.get('/notifikasi');
    assert.equal(halNotifSesudah.status, 200);
    assert.doesNotMatch(halNotifSesudah.body, /Tandai Sudah Dibaca/);

    const aksesPetugas = await client.get('/petugas');
    assert.equal(aksesPetugas.status, 403);
    assert.match(aksesPetugas.body, /Akses Ditolak/i);

    const logout = await client.postForm('/logout', {});
    assert.equal(logout.status, 302);
    assert.equal(logout.headers.get('location'), '/login');

    const setelahLogout = await client.get('/pemohon');
    assert.equal(setelahLogout.status, 302);
    assert.equal(setelahLogout.headers.get('location'), '/login');
  } finally {
    await client.stop();
    db.close();
  }
});

test('UC-1.2 login Petugas seeded berhasil, ditolak ke rute Pemohon (403), dan terkunci setelah 3x gagal', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    const loginPetugas = await client.postForm('/login', {
      email: 'petugas1@sdam-visa.local',
      kata_sandi: 'Petugas123!'
    });
    assert.equal(loginPetugas.status, 302);
    assert.equal(loginPetugas.headers.get('location'), '/petugas');

    const halPetugas = await client.get('/petugas');
    assert.equal(halPetugas.status, 200);

    const aksesPemohon = await client.get('/pemohon');
    assert.equal(aksesPemohon.status, 403);

    const aksesNotif = await client.get('/notifikasi');
    assert.equal(aksesNotif.status, 403);

    await client.postForm('/logout', {});

    for (let i = 1; i <= 3; i += 1) {
      const gagal = await client.postForm('/login', {
        email: 'petugas2@sdam-visa.local',
        kata_sandi: 'SalahTerus1'
      });
      assert.equal(gagal.status, 401);
      if (i === 3) {
        assert.match(gagal.body, /terkunci/i);
      }
    }
  } finally {
    await client.stop();
    db.close();
  }
});

test('POST /notifikasi/:id/dibaca hanya mengizinkan pemilik notifikasi (anti-IDOR)', async () => {
  const db = createTestDb({ seed: true });
  const client = new TestHttpClient(createApp(db));
  await client.start();

  try {
    await client.postForm('/registrasi', {
      nama: 'Pemohon Satu',
      no_paspor: 'P1112223',
      tgl_lahir: '1994-01-10',
      kewarganegaraan: 'Jepang',
      email: 'satu@example.com',
      kata_sandi: 'VisaAman123',
      konfirmasi_kata_sandi: 'VisaAman123',
      persetujuan: 'on'
    });
    const inbox1 = await client.get('/simulasi-kotak-pesan');
    const tok1 = inbox1.body.match(/\/aktivasi\/([a-f0-9]{64})/i)?.[1];
    assert.ok(tok1);
    await client.get(`/aktivasi/${tok1}`);

    client.clearCookies();
    await client.postForm('/registrasi', {
      nama: 'Pemohon Dua',
      no_paspor: 'P4445556',
      tgl_lahir: '1996-02-20',
      kewarganegaraan: 'Korea Selatan',
      email: 'dua@example.com',
      kata_sandi: 'VisaAman123',
      konfirmasi_kata_sandi: 'VisaAman123',
      persetujuan: 'on'
    });
    const inbox2 = await client.get('/simulasi-kotak-pesan');
    const tok2 = inbox2.body.match(/\/aktivasi\/([a-f0-9]{64})/i)?.[1];
    assert.ok(tok2);
    await client.get(`/aktivasi/${tok2}`);

    await client.postForm('/login', {
      email: 'dua@example.com',
      kata_sandi: 'VisaAman123'
    });

    const idorAttempt = await client.postForm('/notifikasi/1/dibaca', {});
    assert.equal(idorAttempt.status, 403);

    // Sesi terpisah (tanpa cookie) tidak boleh melihat kotak pesan simulasi pengguna lain.
    const clientTamu = new TestHttpClient(createApp(db));
    await clientTamu.start();
    try {
      const tamuInbox = await clientTamu.get('/simulasi-kotak-pesan');
      assert.equal(tamuInbox.status, 200);
      assert.doesNotMatch(tamuInbox.body, /\/aktivasi\/[a-f0-9]{64}/i);
      assert.match(tamuInbox.body, /Belum ada pesan simulasi/i);

      const cssRes = await clientTamu.get('/css/style.css');
      assert.equal(cssRes.status, 200);

      const notFoundRes = await clientTamu.get('/rute-tidak-tersedia');
      assert.equal(notFoundRes.status, 404);
    } finally {
      await clientTamu.stop();
    }
  } finally {
    await client.stop();
    db.close();
  }
});
