import { Router, Request, Response } from 'express';
import { KontrolAdmin } from '../controllers/KontrolAdmin';
import { KontrolVisa } from '../controllers/KontrolVisa';
import { SupportedLanguage, translate } from '../i18n/translations';
import { wajibRole } from '../middlewares/authMiddleware';

function parsePositiveInt(raw: unknown, fallback = 1): number {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return fallback;
  }
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : fallback;
}

export function buatAdminRoutes(
  kontrolAdmin: KontrolAdmin,
  kontrolVisa: KontrolVisa
): Router {
  const router = Router();

  router.get('/admin', wajibRole('ADMIN'), (_req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const report = kontrolAdmin.ambilRingkasan();
    const samplePemohon = kontrolAdmin.daftarPemohon({ page: 1, pageSize: 25 });

    res.render('admin/dashboard', {
      judul: translate(lang, 'title.dashAdmin'),
      report,
      samplePemohon
    });
  });

  router.get('/admin/pemohon', wajibRole('ADMIN'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const page = parsePositiveInt(req.query.page, 1);
    const pageSize = parsePositiveInt(req.query.pageSize, 50);

    const hasil = kontrolAdmin.daftarPemohon({ q, page, pageSize });

    res.render('admin/pemohon-list', {
      judul: translate(lang, 'title.adminApplicants'),
      hasil,
      filter: { q, pageSize: hasil.pageSize }
    });
  });

  router.get('/admin/pemohon/:id', wajibRole('ADMIN'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPemohon = parsePositiveInt(req.params.id, 0);
    if (!idPemohon) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'admin.errApplicantNotFound')
      });
      return;
    }

    const detailPemohon = kontrolAdmin.ambilDetailPemohon(idPemohon, lang);
    if (!detailPemohon) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'admin.errApplicantNotFound')
      });
      return;
    }

    res.render('admin/pemohon-detail', {
      judul: translate(lang, 'title.adminApplicantDetail'),
      detailPemohon
    });
  });

  router.get('/admin/pengajuan', wajibRole('ADMIN'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'SEMUA';
    const kodeJenis =
      typeof req.query.kode_jenis === 'string' ? req.query.kode_jenis : 'SEMUA';
    const page = parsePositiveInt(req.query.page, 1);
    const pageSize = parsePositiveInt(req.query.pageSize, 50);

    const hasil = kontrolAdmin.daftarPengajuan({ q, status, kodeJenis, page, pageSize });
    const daftarJenisVisa = kontrolVisa.daftarJenisVisa();

    res.render('admin/pengajuan-list', {
      judul: translate(lang, 'title.adminApplications'),
      hasil,
      daftarJenisVisa,
      filter: { q, status, kodeJenis, pageSize: hasil.pageSize }
    });
  });

  router.get('/admin/pengajuan/:id', wajibRole('ADMIN'), (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const idPermohonan = parsePositiveInt(req.params.id, 0);
    if (!idPermohonan) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    const data = kontrolAdmin.ambilDetailPengajuan(idPermohonan, lang);
    if (!data) {
      res.status(404).render('errors/404', {
        judul: translate(lang, 'title.404'),
        pesan: translate(lang, 'err.notFoundApp')
      });
      return;
    }

    res.render('admin/pengajuan-detail', {
      judul: translate(lang, 'title.adminApplicationDetail'),
      detail: data.detail,
      qrSvg: data.qrSvg,
      urlVerifikasi: data.urlVerifikasi
    });
  });

  router.get('/admin/laporan', wajibRole('ADMIN'), (_req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const report = kontrolAdmin.ambilRingkasan();

    res.render('admin/laporan', {
      judul: translate(lang, 'title.adminReport'),
      report
    });
  });

  router.get('/admin/laporan/csv', wajibRole('ADMIN'), (_req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const csv = kontrolAdmin.eksporLaporanCsv(lang);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rekapitulasi-sdam-visa.csv"');
    res.send(csv);
  });

  return router;
}
