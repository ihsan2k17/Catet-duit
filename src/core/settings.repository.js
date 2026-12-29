/**
 * settings.repository.js — baca sheet "settings" (default-nya di config/settings.config.js).
 * Ubah value di sheet → langsung kepakai di request berikutnya, tanpa clasp push.
 */
const SettingsRepository = {
  _memo: null, // sheet cuma dibaca sekali per request

  /** Default + isi sheet settings. Sheet cuma dibaca sekali per request. */
  semua() {
    if (SettingsRepository._memo) return SettingsRepository._memo;

    const hasil = {};
    Object.keys(DEFAULT_SETTINGS).forEach((k) => {
      hasil[k] = DEFAULT_SETTINGS[k].value;
    });

    const sh = SheetRepository.sheet(CONFIG.SHEETS.SETTINGS.name);
    if (sh && sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 2)
        .getValues()
        .forEach(([k, v]) => {
          k = String(k).trim();
          if (k && v !== '' && v !== null) hasil[k] = v;
        });
    }

    SettingsRepository._memo = hasil;
    return hasil;
  },

  /** Ambil satu setting (nilai dari sheet, atau default kalau kosong). */
  ambil(key) {
    const semua = SettingsRepository.semua();
    if (!(key in semua)) {
      throw new Error('Setting "' + key + '" nggak dikenal. Tambahin dulu di DEFAULT_SETTINGS.');
    }
    return semua[key];
  },

  /** Sama kayak SettingsRepository.ambil, tapi dipastiin angka. Kalau isinya ngaco, balik ke default. */
  angka(key) {
    const n = Number(SettingsRepository.ambil(key));
    if (Number.isFinite(n)) return n;
    console.warn('Setting ' + key + ' bukan angka, pakai default.');
    return Number(DEFAULT_SETTINGS[key].value);
  },

  /** Buat setting ya/tidak: TRUE, ya, yes, 1, aktif = true. */
  bool(key) {
    return Util.isAktif(SettingsRepository.ambil(key));
  },
};
