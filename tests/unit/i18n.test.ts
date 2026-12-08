import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  normalizeLanguage,
  translate,
  translateCountry,
  translateStatus,
  translateVisaName,
  getRoleThemeMeta,
  getTranslationKeys
} from '../../src/i18n/translations';

test('i18n mendukung Bahasa Indonesia, English, dan Bahasa Melayu secara lengkap dan konsisten', () => {
  assert.deepEqual(SUPPORTED_LANGUAGES, ['id', 'en', 'ms']);
  assert.equal(normalizeLanguage(undefined), 'id');
  assert.equal(normalizeLanguage('EN'), 'en');
  assert.equal(normalizeLanguage('ms'), 'ms');
  assert.equal(normalizeLanguage('fr'), 'id');

  assert.equal(translate('id', 'nav.login'), 'Masuk');
  assert.equal(translate('en', 'nav.login'), 'Sign In');
  assert.equal(translate('ms', 'nav.login'), 'Log Masuk');

  assert.equal(translateStatus('id', 'Menunggu Verifikasi'), 'Menunggu Verifikasi');
  assert.equal(translateStatus('en', 'Menunggu Verifikasi'), 'Pending Verification');
  assert.equal(translateStatus('ms', 'Menunggu Verifikasi'), 'Menunggu Pengesahan');

  assert.equal(translateVisaName('id', 'V-WSB', 'fallback'), 'Visa Kunjungan Wisata/Sosial Budaya');
  assert.equal(translateVisaName('en', 'V-WSB', 'fallback'), 'Tourism / Socio-Cultural Visit Visa');
  assert.equal(translateVisaName('ms', 'V-WSB', 'fallback'), 'Visa Lawatan Pelancongan / Sosio-Budaya');
  assert.equal(translateVisaName('en', 'V-KRJ', 'fallback'), 'Limited Stay Visa for Employment');
  assert.equal(translateVisaName('ms', 'V-STD', 'fallback'), 'Visa Tinggal Terhad untuk Pengajian');

  assert.equal(translateCountry('id', 'Amerika Serikat'), 'Amerika Serikat');
  assert.equal(translateCountry('en', 'Amerika Serikat'), 'United States');
  assert.equal(translateCountry('ms', 'Amerika Serikat'), 'Amerika Syarikat');

  // Interpolasi parameter bekerja tanpa meninggalkan placeholder
  const msgEn = translate('en', 'msg.uploadSuccess', { filename: 'passport.pdf' });
  assert.match(msgEn, /passport\.pdf/);
  assert.doesNotMatch(msgEn, /\{filename\}/);

  // Semua kunci harus tersedia di ketiga bahasa, tidak kosong, tanpa em-dash, dan konsisten placeholder
  const idKeys = getTranslationKeys('id');
  const enKeys = getTranslationKeys('en');
  const msKeys = getTranslationKeys('ms');

  assert.deepEqual(enKeys, idKeys, 'EN dictionary keys must match ID dictionary keys');
  assert.deepEqual(msKeys, idKeys, 'MS dictionary keys must match ID dictionary keys');

  assert.equal(
    translate('id', 'brand.footer'),
    'Portal Layanan Visa Indonesia — Sistem demonstrasi akademik, bukan layanan resmi Direktorat Jenderal Imigrasi.'
  );

  for (const key of idKeys) {
    const idVal = translate('id', key);
    for (const lang of SUPPORTED_LANGUAGES) {
      const val = translate(lang, key);
      assert.ok(val.trim().length > 0, `Key ${key} in ${lang} must not be empty`);
      if (key !== 'brand.footer') {
        assert.doesNotMatch(val, /—/, `Key ${key} in ${lang} must not contain em dash`);
      }
      const idPlaceholders = Array.from(idVal.matchAll(/\{[a-zA-Z0-9_]+\}/g)).map((m) => m[0]).sort();
      const langPlaceholders = Array.from(val.matchAll(/\{[a-zA-Z0-9_]+\}/g)).map((m) => m[0]).sort();
      assert.deepEqual(
        langPlaceholders,
        idPlaceholders,
        `Placeholder mismatch for key ${key} in ${lang}`
      );
    }
  }
});

test('Role theme metadata memetakan PEMOHON, PETUGAS, dan ADMIN dengan warna tepat', () => {
  assert.equal(getRoleThemeMeta('PEMOHON').cssClass, 'role-pemohon');
  assert.equal(getRoleThemeMeta('PEMOHON').hex, '#173B68');
  assert.equal(getRoleThemeMeta('PETUGAS').cssClass, 'role-petugas');
  assert.equal(getRoleThemeMeta('PETUGAS').hex, '#68449A');
  assert.equal(getRoleThemeMeta('ADMIN').cssClass, 'role-admin');
  assert.equal(getRoleThemeMeta('ADMIN').hex, '#176B55');
});
