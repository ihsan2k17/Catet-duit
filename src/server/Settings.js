/**
 * Settings.js — setting yang bisa diubah TANPA clasp push (mirip appsettings.json di Blazor).
 *
 * Nilainya dibaca dari sheet "settings" (kolom: key | value | keterangan).
 * Ubah value di sheet → langsung kepakai di request berikutnya.
 * Nggak perlu clasp push, nggak perlu deploy ulang.
 * Kalau key-nya nggak ada atau value-nya kosong di sheet, yang dipakai default di bawah.
 *
 * Format key pakai "Grup:Nama", sama kayak konfigurasi .NET (mis. "Auth:SesiMenit").
 *
 * Nambah setting baru:
 *   1. Tambahin di DEFAULT_SETTINGS.
 *   2. Baca di kode: setting_('Grup:Nama') atau settingAngka_('Grup:Nama').
 *   3. clasp push, terus run setupSpreadsheet → key baru otomatis muncul di sheet settings
 *      (value yang udah lu ubah di sheet nggak bakal ditimpa).
 *
 * Yang RAHASIA (pepper, API key, token) jangan taruh di sini, taruh di Script Properties
 * (Project Settings → Script Properties), kayak user-secrets / environment variable di .NET.
 */

const DEFAULT_SETTINGS = {
  'Auth:SesiMenit': {
    value: 360,
    ket: 'Lama sesi login, dalam menit (maksimal 360 = 6 jam)',
  },
  'Auth:MaksGagal': {
    value: 5,
    ket: 'Salah password berapa kali sebelum akun dikunci sementara',
  },
  'Auth:KunciMenit': {
    value: 10,
    ket: 'Lama akun dikunci (menit) setelah kebanyakan salah password',
  },
  'Auth:MinPassword': {
    value: 8,
    ket: 'Panjang minimal password pas daftar',
  },
  'Register:Buka': {
    value: true,
    ket: 'TRUE = orang boleh daftar sendiri. FALSE = halaman daftar ditutup',
  },
  'Register:LangsungAktif': {
    value: false,
    ket: 'TRUE = akun baru langsung bisa login. FALSE = nunggu admin centang isactive di sheet users',
  },
  'Transaksi:Bersama': {
    value: false,
    ket: 'TRUE = semua user lihat semua transaksi (dompet bareng). FALSE = tiap user cuma lihat transaksinya sendiri',
  },
  'Register:RoleDefault': {
    value: 'user',
    ket: 'Role buat akun yang daftar sendiri (harus salah satu dari CONFIG.ROLE)',
  },
  'Struk:ModelKategori': {
    value: 'otomatis',
    ket: 'Model ML tebak kategori struk. otomatis = dipakai kalau udah kebukti akurat (dari Log Baca), aktif = selalu dipakai, mati = nggak dipakai',
  },
};

/** Ambil satu setting (nilai dari sheet, atau default kalau kosong). */
function setting_(key) {
  const semua = semuaSetting_();
  if (!(key in semua)) {
    throw new Error('Setting "' + key + '" nggak dikenal. Tambahin dulu di DEFAULT_SETTINGS.');
  }
  return semua[key];
}

/** Sama kayak setting_, tapi dipastiin angka. Kalau isinya ngaco, balik ke default. */
function settingAngka_(key) {
  const n = Number(setting_(key));
  if (Number.isFinite(n)) return n;
  console.warn('Setting ' + key + ' bukan angka, pakai default.');
  return Number(DEFAULT_SETTINGS[key].value);
}

/** Buat setting ya/tidak: TRUE, ya, yes, 1, aktif = true. */
function settingBool_(key) {
  return isAktif_(setting_(key));
}

/** Default + isi sheet settings. Sheet cuma dibaca sekali per request. */
function semuaSetting_() {
  if (semuaSetting_.memo) return semuaSetting_.memo;

  const hasil = {};
  Object.keys(DEFAULT_SETTINGS).forEach((k) => {
    hasil[k] = DEFAULT_SETTINGS[k].value;
  });

  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.SETTINGS.name);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2)
      .getValues()
      .forEach(([k, v]) => {
        k = String(k).trim();
        if (k && v !== '' && v !== null) hasil[k] = v;
      });
  }

  semuaSetting_.memo = hasil;
  return hasil;
}

/** Dipanggil dari setupSpreadsheet: tambahin key yang belum ada, value lama nggak ditimpa. */
function isiSettingsDefault_(sh) {
  sh.getRange('A2:A').setNumberFormat('@');
  const ada =
    sh.getLastRow() > 1
      ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map((r) => String(r[0]).trim())
      : [];
  const baru = Object.keys(DEFAULT_SETTINGS)
    .filter((k) => !ada.includes(k))
    .map((k) => [k, DEFAULT_SETTINGS[k].value, DEFAULT_SETTINGS[k].ket]);
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 3).setValues(baru);
}

/** Menit → detik buat CacheService (batasnya 1 detik s/d 6 jam). */
function detikCache_(menit) {
  return Math.max(1, Math.min(21600, Math.round(menit * 60)));
}
