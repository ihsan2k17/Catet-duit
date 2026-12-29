/**
 * Setup.js — atur spreadsheet Catet Duit langsung dari kode.
 *
 * Cara pakai:
 *   1. Edit CONFIG di bawah sesuai selera (nama sheet, kolom, kategori, dll).
 *   2. `clasp push`
 *   3. Jalankan fungsi setupSpreadsheet() dari editor Apps Script.
 *
 * Aman dijalanin berkali-kali: sheet yang sudah ada dipakai ulang, data lama nggak dihapus.
 */

const CONFIG = {
  // Mau pakai spreadsheet yang sudah ada? Isi ID-nya (ambil dari URL: .../spreadsheets/d/<ID>/edit).
  // Kosongin aja kalau mau script bikinin spreadsheet baru otomatis.
  SPREADSHEET_ID: '',
  NAMA_FILE: 'Catet Duit',

  TIMEZONE: 'Asia/Jakarta',
  LOCALE: 'id_ID',

  SHEETS: {
    SAHAMTRANSAKSI:{
      name: 'Saham Transaksi',
      headers: ['tanggal', 'tahun', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'total harga dalam lot', 'ppn', 'wd','user'],
      widths: [110, 80, 120, 200, 150, 120, 140, 140, 80, 80],
    },
    MASTERJENISTRANSAKSI:{
      name:'Master Jenis Transaksi',
      // arah: Masuk = saham bertambah (+), Keluar = saham berkurang (−).
      // Kolom baru selalu ditaruh paling belakang biar data lama nggak geser.
      headers: ['jenis id', 'jenis', 'keterangan', 'arah'],
      widths: [200, 150, 120, 90],
    },
    MASTERJENISSAHAMTRANSAKSI : {
      name:'Master Jenis Saham',
      headers: ['jenis saham id', 'jenis saham', 'keterangan'],
      widths: [200, 150, 120],
    },
    REKSADANATRANSAKSI:{
      name:'Reksadana Transaksi',
      headers:['tanggal','tahun', 'jenis transaksi', 'portfolio', 'jenis reksadana','produk reksadana', 'jumlah uang', 'nav', 'jumlah unit', 'keuntungan', 'user'],
      widths:[110, 80, 120, 200, 150, 150, 140, 140, 140, 140, 200],
    },
    MASTERPORTFOLIOTRANSAKSI: {
      name:'Master Portfolio',
      // user = pemilik portfolio (tiap user punya portfolio sendiri)
      headers: ['portfolio id', 'portfolio', 'keterangan', 'user'],
      widths: [200, 150, 120, 200],
    },
    MASTERJENISREKSADANATRANSAKSI:{
      name:'Master Jenis Reksadana',
      headers:['jenis reksadana id', 'jenis reksadana', 'keterangan'],
      widths:[200, 150, 120],
    },
    MASTERPRODUCTREKSADANATRANSAKSI: {
      name:'Master Product Reksadana',
      headers: ['id', 'jenis reksadana', 'produk reksadana', 'keterangan'],
      widths: [200, 150, 150, 120],
    },
    TRANSAKSI: {
      name: 'Transaksi',
      // Kolom baru selalu ditaruh di belakang biar data lama nggak geser.
      // Email = pemilik transaksi, ID = buat edit/hapus nanti, Dibuat = kapan dicatat.
      headers: ['Tanggal', 'Keterangan', 'Kategori', 'Tipe', 'Jumlah', 'Akun', 'Catatan', 'Email', 'ID', 'Dibuat'],
      widths: [110, 240, 150, 110, 140, 120, 220, 200, 90, 140],
    },
    KATEGORI: {
      name: 'Kategori',
      headers: ['Kategori', 'Tipe'],
      widths: [180, 120],
    },
    USERS: {
      name: 'users',
      headers: ['email','password', 'role', 'isactive'],
      widths: [110, 110, 90, 60],
    },
    SETTINGS: {
      name: 'settings',
      headers: ['key', 'value', 'keterangan'],
      widths: [200, 120, 400],
    },
    MENU: {
      name: 'menu',
      headers: ['key', 'label', 'icon', 'role', 'urutan', 'aktif', 'parent'],
      widths: [140, 180, 60, 160, 70, 60, 140],
    },
    // Catatan koreksi hasil baca struk, bahan belajar model (lihat BelajarTransaksi.js)
    LOGBACA: {
      name: 'Log Baca',
      headers: ['waktu', 'user', 'sumber', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 70, 120, 400, 320, 320, 140],
    },
    // Catatan koreksi hasil baca screenshot order saham (lihat BelajarTransaksiSaham.js)
    LOGBACASAHAM: {
      name: 'Log Baca Saham',
      headers: ['waktu', 'user', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 120, 400, 320, 320, 140],
    },
    // Catatan koreksi hasil baca screenshot reksadana (lihat BelajarTransaksiReksadana.js)
    LOGBACAREKSADANA: {
      name: 'Log Baca Reksadana',
      headers: ['waktu', 'user', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 120, 400, 320, 320, 140],
    },
  },

  TIPE: ['Pemasukan', 'Pengeluaran'],
  ARAH: ['Masuk', 'Keluar'], // pilihan kolom "arah" di Master Jenis Transaksi
  ROLE: ['admin', 'user'],

  // key = nama folder di src/pages/, role kosong = semua role boleh.
  // parent kosong = menu utama. parent diisi key menu lain = jadi sub menu (child) dari menu itu.
  // Menu yang punya sub menu = grup: nggak butuh folder halaman sendiri.
  // Key yang belum ada di sheet menu bakal ditambahin pas setupSpreadsheet (yang udah ada nggak diubah).
  MENU_AWAL: [
    // ['keuangan', 'Keuangan', '💰', '', 1, true, ''],
    // ['dashboard', 'Dashboard', '🏠', '', 1, true, 'keuangan'],
    // ['transaksi', 'Transaksi', '✏️', '', 2, true, 'keuangan'],
  ],

  // Cuma diisi kalau sheet Kategori masih kosong.
  KATEGORI_AWAL: [
    ['Gaji', 'Pemasukan'],
    ['Bonus', 'Pemasukan'],
    ['Makan & Minum', 'Pengeluaran'],
    ['Transportasi', 'Pengeluaran'],
    ['Belanja', 'Pengeluaran'],
    ['Tagihan', 'Pengeluaran'],
    ['Hiburan', 'Pengeluaran'],
    ['Lainnya', 'Pengeluaran'],
  ],

  FORMAT_TANGGAL: 'dd/mm/yyyy',
  FORMAT_RUPIAH: '"Rp "#,##0',
  WARNA_HEADER: '#1f4e79',
};

/**
 * Jalankan ini sekali buat nyiapin semua sheet (dari editor).
 * Bisa juga dari web lewat halaman Setup (khusus admin, lihat SetupWeb.js).
 */
function setupSpreadsheet() {
  hanyaPemilik_(); // fungsi ini publik, jadi dijaga biar nggak bisa dipanggil dari web app
  const hasil = jalankanSetup_();
  teksHasilSetup_(hasil).forEach((baris) => console.log(baris));
  console.log('Spreadsheet siap: ' + hasil.url);
}

/**
 * Isi setup yang sebenarnya. Dipanggil setupSpreadsheet() (editor) & jalankanSetupWeb() (halaman Setup).
 * Balikin catatan apa aja yang berubah (bentuknya sama kayak rencanaSetup_, plus idDiisi & url).
 */
function jalankanSetup_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000); // biar nggak barengan sama yang lagi nyimpen data
  try {
    const ss = getSpreadsheet_();
    const hasil = rencanaSetup_(ss); // dicatat dulu sebelum ada yang ditulis
    isiSetup_(ss);
    hasil.idDiisi = isiIdKosong_(ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI.name));
    hasil.url = ss.getUrl();
    return hasil;
  } finally {
    lock.releaseLock();
  }
}

/** Langkah-langkah setup (isinya sama kayak setupSpreadsheet versi lama). */
function isiSetup_(ss) {
  ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);
  ss.setSpreadsheetLocale(CONFIG.LOCALE);

  // Kolom "parent" baru ditambahin ke sheet menu? Dicek sebelum header ditulis ulang,
  // biar menu lama bisa dikelompokin sekali (lihat formatMenu_).
  const shMenuLama = ss.getSheetByName(CONFIG.SHEETS.MENU.name);
  const parentBaru =
    !!shMenuLama &&
    shMenuLama.getLastRow() > 1 &&
    !shMenuLama
      .getRange(1, 1, 1, shMenuLama.getLastColumn())
      .getValues()[0]
      .map((x) => String(x).trim().toLowerCase())
      .includes('parent');

  Object.values(CONFIG.SHEETS).forEach((def) => setupSheet_(ss, def));
  const shTransaksi = ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
  const shKategori = ss.getSheetByName(CONFIG.SHEETS.KATEGORI.name);

  if (shKategori.getLastRow() < 2) {
    shKategori
      .getRange(2, 1, CONFIG.KATEGORI_AWAL.length, 2)
      .setValues(CONFIG.KATEGORI_AWAL);
  }
  shKategori.getRange('B2:B').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.TIPE, true).build()
  );

  formatTransaksi_(shTransaksi, shKategori, ss.getSheetByName(CONFIG.SHEETS.USERS.name));
  formatMasterJenis_(ss.getSheetByName(CONFIG.SHEETS.MASTERJENISTRANSAKSI.name));
  formatUsers_(ss.getSheetByName(CONFIG.SHEETS.USERS.name));
  isiSettingsDefault_(ss.getSheetByName(CONFIG.SHEETS.SETTINGS.name));
  formatMenu_(ss.getSheetByName(CONFIG.SHEETS.MENU.name), parentBaru);
}

/**
 * Apa aja yang bakal berubah kalau setup dijalanin. Cuma baca, nggak nulis apa-apa.
 * Dipakai halaman Setup buat nampilin kondisi spreadsheet sebelum tombolnya diklik.
 *   sheets: [{ nama, baru, baris, kolomTambah: [nama], kolomTimpa: [{ kolom: 'C', lama, baru }] }]
 *   menuBaru: [key], settingBaru: [key], kategoriAwal: true/false
 */
function rencanaSetup_(ss) {
  const rapih = (x) => String(x === null || x === undefined ? '' : x).trim();
  const isiKolom = (sh, nomorKolom) =>
    sh && sh.getLastRow() > 1 ? sh.getRange(2, nomorKolom, sh.getLastRow() - 1, 1).getValues().map((r) => rapih(r[0])) : [];

  const sheets = Object.keys(CONFIG.SHEETS).map((kunci) => {
    const def = CONFIG.SHEETS[kunci];
    const sh = ss.getSheetByName(def.name);
    if (!sh) return { nama: def.name, baru: true, baris: 0, kolomTambah: def.headers.slice(), kolomTimpa: [] };

    // Header ditulis ulang dari CONFIG mulai kolom A. Kolom yang isinya beda = bakal ketimpa.
    const lebar = Math.min(Math.max(sh.getLastColumn(), def.headers.length), sh.getMaxColumns());
    const lama = lebar > 0 ? sh.getRange(1, 1, 1, lebar).getValues()[0].map(rapih) : [];
    const kolomTambah = [];
    const kolomTimpa = [];
    def.headers.forEach((nama, i) => {
      const l = lama[i] || '';
      if (!l) kolomTambah.push(nama);
      else if (l.toLowerCase() !== nama.toLowerCase()) kolomTimpa.push({ kolom: kolomHuruf_(i + 1), lama: l, baru: nama });
    });
    return { nama: def.name, baru: false, baris: Math.max(sh.getLastRow() - 1, 0), kolomTambah: kolomTambah, kolomTimpa: kolomTimpa };
  });

  const shMenu = ss.getSheetByName(CONFIG.SHEETS.MENU.name);
  const keyMenu = isiKolom(shMenu, CONFIG.SHEETS.MENU.headers.indexOf('key') + 1);
  const shSettings = ss.getSheetByName(CONFIG.SHEETS.SETTINGS.name);
  const keySetting = isiKolom(shSettings, 1);
  const shKategori = ss.getSheetByName(CONFIG.SHEETS.KATEGORI.name);

  return {
    sheets: sheets,
    menuBaru: CONFIG.MENU_AWAL.map((m) => m[0]).filter((k) => keyMenu.indexOf(k) < 0),
    settingBaru: Object.keys(DEFAULT_SETTINGS).filter((k) => keySetting.indexOf(k) < 0),
    kategoriAwal: !shKategori || shKategori.getLastRow() < 2,
  };
}

/** Hasil setup → baris-baris teks buat log (editor) / ringkasan (halaman Setup). */
function teksHasilSetup_(hasil) {
  const baris = [];
  const baru = hasil.sheets.filter((s) => s.baru).map((s) => s.nama);
  if (baru.length) baris.push('Sheet baru: ' + baru.join(', '));
  hasil.sheets.filter((s) => !s.baru && s.kolomTambah.length).forEach((s) => {
    baris.push('Kolom ditambah di ' + s.nama + ': ' + s.kolomTambah.join(', '));
  });
  hasil.sheets.forEach((s) => {
    s.kolomTimpa.forEach((k) => baris.push('Header ' + s.nama + ' kolom ' + k.kolom + ' ditimpa: "' + k.lama + '" → "' + k.baru + '"'));
  });
  if (hasil.menuBaru.length) baris.push('Menu ditambah: ' + hasil.menuBaru.join(', '));
  if (hasil.settingBaru.length) baris.push('Setting ditambah: ' + hasil.settingBaru.join(', '));
  if (hasil.kategoriAwal) baris.push('Kategori awal diisi (' + CONFIG.KATEGORI_AWAL.length + ' kategori)');
  if (hasil.idDiisi) baris.push('ID transaksi yang kosong diisi: ' + hasil.idDiisi + ' baris');
  if (!baris.length) baris.push('Semua udah sesuai, nggak ada yang berubah (format & dropdown tetap dirapihin ulang).');
  return baris;
}

/**
 * Ambil spreadsheet yang dipakai project ini. Dipakai juga sama kode lain,
 * misal: const sh = getSpreadsheet_().getSheetByName('Transaksi');
 *
 * Urutan: script bound (nempel ke spreadsheet) → CONFIG.SPREADSHEET_ID →
 * ID yang pernah disimpan di Script Properties → bikin spreadsheet baru.
 */
function getSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet(); // null kalau script standalone
  if (active) return active;

  const props = PropertiesService.getScriptProperties();
  const id = CONFIG.SPREADSHEET_ID || props.getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);

  const ss = SpreadsheetApp.create(CONFIG.NAMA_FILE);
  ss.getSheets()[0].setName(Object.values(CONFIG.SHEETS)[0].name);
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function setupSheet_(ss, def) {
  const sh = ss.getSheetByName(def.name) || ss.insertSheet(def.name);

  sh.getRange(1, 1, 1, def.headers.length)
    .setValues([def.headers])
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground(CONFIG.WARNA_HEADER)
    .setHorizontalAlignment('center');

  sh.setFrozenRows(1);
  (def.widths||[]).forEach((w, i) => sh.setColumnWidth(i + 1, w));
  return sh;
}

function formatTransaksi_(sh, shKategori, shUsers) {
  const headers = CONFIG.SHEETS.TRANSAKSI.headers;
  const col = (nama) => headers.indexOf(nama) + 1;
  const n = sh.getMaxRows() - 1; // semua baris di bawah header

  const kolTanggal = sh.getRange(2, col('Tanggal'), n);
  const kolKategori = sh.getRange(2, col('Kategori'), n);
  const kolTipe = sh.getRange(2, col('Tipe'), n);
  const kolJumlah = sh.getRange(2, col('Jumlah'), n);

  // Format angka & tanggal
  kolTanggal.setNumberFormat(CONFIG.FORMAT_TANGGAL);
  kolJumlah.setNumberFormat(CONFIG.FORMAT_RUPIAH);
  sh.getRange(2, col('Dibuat'), n).setNumberFormat('dd/mm/yyyy hh:mm');

  // Email pemilik: dropdown dari sheet users (biar gampang kalau ngisi manual di sheet).
  // Cuma ngasih tanda peringatan kalau nggak cocok, nggak nolak (beda huruf besar/kecil tetap aman).
  sh.getRange(2, col('Email'), n).setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInRange(shUsers.getRange('A2:A'), true)
      .setAllowInvalid(true)
      .build()
  );

  // Validasi / dropdown
  kolTanggal.setDataValidation(
    SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build()
  );
  kolTipe.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(CONFIG.TIPE, true)
      .setAllowInvalid(false)
      .build()
  );
  kolKategori.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInRange(shKategori.getRange('A2:A'), true)
      .setAllowInvalid(false)
      .build()
  );
  kolJumlah.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireNumberGreaterThan(0)
      .setAllowInvalid(false)
      .build()
  );

  // Warna jumlah: hijau buat pemasukan, merah buat pengeluaran
  const tipe = kolomHuruf_(col('Tipe'));
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(`=$${tipe}2="Pemasukan"`)
      .setFontColor('#137333')
      .setRanges([kolJumlah])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(`=$${tipe}2="Pengeluaran"`)
      .setFontColor('#c5221f')
      .setRanges([kolJumlah])
      .build(),
  ]);
}

function formatUsers_(sh) {
  const headers = CONFIG.SHEETS.USERS.headers;
  const col = (nama) => headers.indexOf(nama) + 1;
  const n = sh.getMaxRows() - 1;

  // Password disimpan sebagai teks, biar "0123" nggak berubah jadi angka 123.
  sh.getRange(2, col('password'), n).setNumberFormat('@');
  sh.getRange(2, col('role'), n).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.ROLE, true).build()
  );
  sh.getRange(2, col('isactive'), n).setDataValidation(
    SpreadsheetApp.newDataValidation().requireCheckbox().build()
  );
}

function formatMenu_(sh, parentBaru) {
  const headers = CONFIG.SHEETS.MENU.headers;
  const col = (nama) => headers.indexOf(nama) + 1;
  const n = sh.getMaxRows() - 1;

  sh.getRange(1, col('role')).setNote(
    'Kosongin = semua role boleh.\nBeberapa role pisahin pakai koma, contoh: admin,user'
  );
  sh.getRange(1, col('parent')).setNote(
    'Kosongin = menu utama (di sidebar / drawer).\n' +
      'Isi key menu lain = jadi sub menu dari menu itu. Di HP, sub menu muncul di bottom bar.\n' +
      'Cuma 1 tingkat: sub menu nggak bisa punya sub menu lagi.'
  );
  sh.getRange(2, col('urutan'), n).setNumberFormat('0');
  sh.getRange(2, col('aktif'), n).setDataValidation(
    SpreadsheetApp.newDataValidation().requireCheckbox().build()
  );
  // Tambahin menu yang key-nya belum ada. Menu yang udah ada (dan yang lu ubah) nggak disentuh.
  // Mau nyembunyiin menu? Jangan dihapus barisnya, cukup hilangin centang "aktif".
  const ada =
    sh.getLastRow() > 1
      ? sh.getRange(2, col('key'), sh.getLastRow() - 1, 1).getValues().map((r) => String(r[0]).trim())
      : [];
  const baru = CONFIG.MENU_AWAL.filter((m) => !ada.includes(m[0]));
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, headers.length).setValues(baru);

  // Sekali aja, pas kolom parent baru muncul: menu lama dikelompokin sesuai MENU_AWAL.
  // Parent yang udah diisi nggak ditimpa. Mau balik jadi menu utama? Kosongin sel parent-nya.
  if (parentBaru) {
    const iParent = col('parent') - 1;
    const awal = {};
    CONFIG.MENU_AWAL.forEach((m) => (awal[m[0]] = m[iParent]));
    sh.getRange(2, 1, sh.getLastRow() - 1, headers.length)
      .getValues()
      .forEach((r, i) => {
        const key = String(r[col('key') - 1]).trim();
        if (awal[key] && !String(r[iParent] || '').trim()) sh.getRange(i + 2, col('parent')).setValue(awal[key]);
      });
  }
}

/** Transaksi yang diketik manual di sheet belum punya ID → dikasih, biar bisa diubah/hapus dari web. */
function isiIdKosong_(sh) {
  const headers = CONFIG.SHEETS.TRANSAKSI.headers;
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const tanggal = sh.getRange(2, headers.indexOf('Tanggal') + 1, n, 1).getValues();
  const kolId = sh.getRange(2, headers.indexOf('ID') + 1, n, 1);
  const ids = kolId.getValues();
  let diisi = 0;
  ids.forEach((r, i) => {
    if (!String(r[0]).trim() && tanggal[i][0] !== '') {
      r[0] = idBaru_();
      diisi++;
    }
  });
  if (diisi) kolId.setValues(ids);
  return diisi; // jumlah baris yang dikasih ID
}

function idBaru_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

/** Master Jenis Transaksi: kolom "arah" dikasih dropdown Masuk / Keluar. */
function formatMasterJenis_(sh) {
  const huruf = kolomHuruf_(CONFIG.SHEETS.MASTERJENISTRANSAKSI.headers.indexOf('arah') + 1);
  sh.getRange(huruf + '2:' + huruf).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.ARAH, true).setAllowInvalid(false).build()
  );
}

function kolomHuruf_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
