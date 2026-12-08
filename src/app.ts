import express, { Express } from 'express';
import session from 'express-session';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { envConfig } from './config/env';
import { getDb } from './db/connection';
import { KontrolAkun } from './controllers/KontrolAkun';
import { KontrolAdmin } from './controllers/KontrolAdmin';
import { KontrolManajemenAkun } from './controllers/KontrolManajemenAkun';
import { KontrolEVisa } from './controllers/KontrolEVisa';
import { KontrolNotifikasi } from './controllers/KontrolNotifikasi';
import { KontrolPembayaran } from './controllers/KontrolPembayaran';
import { KontrolPermohonan } from './controllers/KontrolPermohonan';
import { KontrolVerifikasi } from './controllers/KontrolVerifikasi';
import { KontrolVisa } from './controllers/KontrolVisa';
import { PenggunaEntity } from './entities/PenggunaEntity';
import { buatAdminRoutes } from './routes/adminRoutes';
import { buatAkunRoutes } from './routes/akunRoutes';
import { buatManajemenAkunRoutes } from './routes/manajemenAkunRoutes';
import { buatPengajuanRoutes } from './routes/pengajuanRoutes';
import { buatVerifikasiPublikRoutes } from './routes/verifikasiPublikRoutes';
import { buatVerifikasiRoutes } from './routes/verifikasiRoutes';
import { cekAkunAktif, pasangUserLocals, wajibLogin, wajibRole } from './middlewares/authMiddleware';
import { SupportedLanguage, translate } from './i18n/translations';
import { FileStorageService } from './services/FileStorageService';

function resolveAssetDir(subDir: string): string {
  const localDir = path.join(__dirname, subDir);
  if (fs.existsSync(localDir)) {
    return localDir;
  }
  return path.resolve(__dirname, '..', 'src', subDir);
}

export interface CreateAppOptions {
  uploadsDir?: string;
}

export function createApp(
  db: DatabaseSync = getDb(),
  options: CreateAppOptions = {}
): Express {
  const storage = new FileStorageService(options.uploadsDir ?? envConfig.uploadsDir);
  const penggunaEntity = new PenggunaEntity(db);
  const kontrolAkun = new KontrolAkun(db);
  const kontrolNotifikasi = new KontrolNotifikasi(db);
  const kontrolVisa = new KontrolVisa(db);
  const kontrolPermohonan = new KontrolPermohonan(db, storage);
  const kontrolPembayaran = new KontrolPembayaran(db);
  const kontrolVerifikasi = new KontrolVerifikasi(db, storage);
  const kontrolEVisa = new KontrolEVisa(db);
  const kontrolAdmin = new KontrolAdmin(db, storage);
  const kontrolManajemenAkun = new KontrolManajemenAkun(db);

  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', resolveAssetDir('views'));

  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());

  app.use(
    session({
      secret: envConfig.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: false,
        maxAge: 1000 * 60 * 60 * 2
      }
    })
  );

  app.use(pasangUserLocals);
  app.use(express.static(resolveAssetDir('public')));
  app.use(cekAkunAktif(db));

  app.use(buatAkunRoutes(kontrolAkun, kontrolNotifikasi));
  app.use(
    buatPengajuanRoutes(
      kontrolVisa,
      kontrolPermohonan,
      kontrolPembayaran,
      kontrolEVisa,
      penggunaEntity
    )
  );
  app.use(buatVerifikasiRoutes(kontrolVerifikasi, kontrolVisa));
  app.use(buatAdminRoutes(kontrolAdmin, kontrolVisa));
  app.use(buatManajemenAkunRoutes(kontrolManajemenAkun));
  app.use(buatVerifikasiPublikRoutes(kontrolEVisa));

  app.get('/', (_req, res) => {
    res.redirect('/login');
  });

  app.get('/health', (_req, res) => {
    res.json({
      sukses: true,
      pesan: 'Layanan Portal Visa berjalan normal.',
      database: db.prepare('SELECT 1 AS status').get()
    });
  });

  app.get('/dashboard', wajibLogin, (req, res) => {
    const tujuan =
      req.session.userRole === 'ADMIN'
        ? '/admin'
        : req.session.userRole === 'PETUGAS'
          ? '/petugas'
          : '/pemohon';
    res.redirect(tujuan);
  });

  app.get('/petugas', wajibRole('PETUGAS'), (req, res) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const semua = kontrolVerifikasi.daftarAntrean({});
    const ringkasanPetugas = {
      menungguVerifikasi: semua.filter((a) => a.status === 'Menunggu Verifikasi').length,
      perluPerbaikan: semua.filter((a) => a.status === 'Perlu Perbaikan').length,
      disetujui: semua.filter((a) => a.status === 'Disetujui').length,
      ditolak: semua.filter((a) => a.status === 'Ditolak').length
    };
    const antreanTerbaru = semua
      .filter((a) => a.status === 'Menunggu Verifikasi')
      .slice(0, 5);

    res.render('dashboard', {
      judul: translate(lang, 'title.dashPetugas'),
      peranLabel: translate(lang, 'role.PETUGAS'),
      namaPengguna: req.session.userName ?? 'Petugas',
      ringkasanPetugas,
      antreanTerbaru
    });
  });

  app.get('/pemohon', wajibRole('PEMOHON'), (req, res) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const daftar = kontrolPermohonan.daftarUntukPemohon(req.session.userId!);
    const notifs = kontrolNotifikasi.daftarUntukPengguna(req.session.userId!);
    const ringkasan = {
      total: daftar.length,
      perluTindakan: daftar.filter(
        (a) =>
          a.status === 'Draf' ||
          a.status === 'Menunggu Pembayaran' ||
          a.status === 'Perlu Perbaikan'
      ).length,
      verifikasi: daftar.filter((a) => a.status === 'Menunggu Verifikasi').length,
      disetujui: daftar.filter((a) => a.status === 'Disetujui').length
    };

    res.render('dashboard', {
      judul: translate(lang, 'title.dashPemohon'),
      peranLabel: translate(lang, 'role.PEMOHON'),
      namaPengguna: req.session.userName ?? 'Pemohon',
      ringkasan,
      daftarTerbaru: daftar.slice(0, 5),
      notifBelumDibaca: notifs.filter((n) => !n.sudahDibaca).length
    });
  });

  app.use((_req, res) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    res.status(404).render('errors/404', {
      judul: translate(lang, 'title.404'),
      pesan: translate(lang, 'err.notFoundPage')
    });
  });

  return app;
}
