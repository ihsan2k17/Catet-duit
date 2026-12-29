/**
 * setup.repository.js — bikin & rapihin semua sheet sesuai config/config.js.
 * Aman dijalanin berkali-kali: sheet yang sudah ada dipakai ulang, data lama nggak dihapus.
 */
const SetupRepository = {
  /**
   * Ambil spreadsheet yang dipakai project ini. Dipakai juga sama kode lain,
   * tapi buat request biasa pakai SheetRepository.spreadsheet() (nggak pernah bikin baru).
   *
   * Urutan: script bound (nempel ke spreadsheet) → CONFIG.SPREADSHEET_ID →
   * ID yang pernah disimpan di Script Properties → bikin spreadsheet baru.
   */
  spreadsheet() {
    const active = SpreadsheetApp.getActiveSpreadsheet(); // null kalau script standalone
    if (active) return active;

    const props = PropertiesService.getScriptProperties();
    const id = CONFIG.SPREADSHEET_ID || props.getProperty('SPREADSHEET_ID');
    if (id) return SpreadsheetApp.openById(id);

    const ss = SpreadsheetApp.create(CONFIG.NAMA_FILE);
    ss.getSheets()[0].setName(Object.values(CONFIG.SHEETS)[0].name);
    props.setProperty('SPREADSHEET_ID', ss.getId());
    return ss;
  },

  /** { url, namaFile } spreadsheet-nya. */
  infoFile(ss) {
    return { url: ss.getUrl(), namaFile: ss.getName() };
  },

  /**
   * Apa aja yang bakal berubah kalau setup dijalanin. Cuma baca, nggak nulis apa-apa.
   * Dipakai halaman Setup buat nampilin kondisi spreadsheet sebelum tombolnya diklik.
   *   sheets: [{ nama, baru, baris, kolomTambah: [nama], kolomTimpa: [{ kolom: 'C', lama, baru }] }]
   *   menuBaru: [key], settingBaru: [key], kategoriAwal: true/false
   */
  rencana(ss) {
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
        else if (l.toLowerCase() !== nama.toLowerCase()) kolomTimpa.push({ kolom: Util.kolomHuruf(i + 1), lama: l, baru: nama });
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
  },

  /** Langkah-langkah setup (isinya sama kayak setupSpreadsheet versi lama). */
  isi(ss) {
    ss.setSpreadsheetTimeZone(CONFIG.TIMEZONE);
    ss.setSpreadsheetLocale(CONFIG.LOCALE);

    // Kolom "parent" baru ditambahin ke sheet menu? Dicek sebelum header ditulis ulang,
    // biar menu lama bisa dikelompokin sekali (lihat SetupRepository.formatMenu).
    const shMenuLama = ss.getSheetByName(CONFIG.SHEETS.MENU.name);
    const parentBaru =
      !!shMenuLama &&
      shMenuLama.getLastRow() > 1 &&
      !shMenuLama
        .getRange(1, 1, 1, shMenuLama.getLastColumn())
        .getValues()[0]
        .map((x) => String(x).trim().toLowerCase())
        .includes('parent');

    Object.values(CONFIG.SHEETS).forEach((def) => SheetRepository.siapkanSheet(ss, def));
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

    SetupRepository.formatTransaksi(shTransaksi, shKategori, ss.getSheetByName(CONFIG.SHEETS.USERS.name));
    SetupRepository.formatMasterJenis(ss.getSheetByName(CONFIG.SHEETS.MASTERJENISTRANSAKSI.name));
    SetupRepository.formatUsers(ss.getSheetByName(CONFIG.SHEETS.USERS.name));
    SetupRepository.isiSettingsDefault(ss.getSheetByName(CONFIG.SHEETS.SETTINGS.name));
    SetupRepository.formatMenu(ss.getSheetByName(CONFIG.SHEETS.MENU.name), parentBaru);
  },

  /** Transaksi yang diketik manual di sheet belum punya ID → dikasih, biar bisa diubah/hapus dari web. */
  isiIdKosong(ss) {
    const sh = ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
    const headers = CONFIG.SHEETS.TRANSAKSI.headers;
    const n = sh.getLastRow() - 1;
    if (n < 1) return 0;
    const tanggal = sh.getRange(2, headers.indexOf('Tanggal') + 1, n, 1).getValues();
    const kolId = sh.getRange(2, headers.indexOf('ID') + 1, n, 1);
    const ids = kolId.getValues();
    let diisi = 0;
    ids.forEach((r, i) => {
      if (!String(r[0]).trim() && tanggal[i][0] !== '') {
        r[0] = Util.idBaru();
        diisi++;
      }
    });
    if (diisi) kolId.setValues(ids);
    return diisi; // jumlah baris yang dikasih ID
  },

  formatTransaksi(sh, shKategori, shUsers) {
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
    const tipe = Util.kolomHuruf(col('Tipe'));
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
  },

  formatUsers(sh) {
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
  },

  formatMenu(sh, parentBaru) {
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
  },

  /** Master Jenis Transaksi: kolom "arah" dikasih dropdown Masuk / Keluar. */
  formatMasterJenis(sh) {
    const huruf = Util.kolomHuruf(CONFIG.SHEETS.MASTERJENISTRANSAKSI.headers.indexOf('arah') + 1);
    sh.getRange(huruf + '2:' + huruf).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.ARAH, true).setAllowInvalid(false).build()
    );
  },

  /** Sheet settings: tambahin key yang belum ada (dari DEFAULT_SETTINGS), value lama nggak ditimpa. */
  isiSettingsDefault(sh) {
    sh.getRange('A2:A').setNumberFormat('@');
    const ada =
      sh.getLastRow() > 1
        ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map((r) => String(r[0]).trim())
        : [];
    const baru = Object.keys(DEFAULT_SETTINGS)
      .filter((k) => !ada.includes(k))
      .map((k) => [k, DEFAULT_SETTINGS[k].value, DEFAULT_SETTINGS[k].ket]);
    if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 3).setValues(baru);
  },
};
