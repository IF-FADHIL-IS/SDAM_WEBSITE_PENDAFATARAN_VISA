import { Router, Request, Response } from 'express';
import { KontrolEVisa } from '../controllers/KontrolEVisa';
import { SupportedLanguage, translate } from '../i18n/translations';

export function buatVerifikasiPublikRoutes(kontrolEVisa: KontrolEVisa): Router {
  const router = Router();

  router.get('/verifikasi-evisa', (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const kodeInput = typeof req.query.kode === 'string' ? req.query.kode.trim() : '';
    const hasil = kodeInput ? kontrolEVisa.verifikasiPublik(kodeInput, lang) : null;

    res.render('status/verifikasi-evisa', {
      judul: translate(lang, 'title.verify'),
      kodeInput,
      hasil
    });
  });

  router.get('/verifikasi-evisa/:kode', (req: Request, res: Response) => {
    const lang: SupportedLanguage = res.locals.lang ?? 'id';
    const kodeInput = typeof req.params.kode === 'string' ? req.params.kode.trim() : '';
    const hasil = kontrolEVisa.verifikasiPublik(kodeInput, lang);

    res.render('status/verifikasi-evisa', {
      judul: translate(lang, 'title.verify'),
      kodeInput,
      hasil
    });
  });

  return router;
}
