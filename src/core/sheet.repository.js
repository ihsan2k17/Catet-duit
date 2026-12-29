/**
 * sheet.repository.js — pintu ke spreadsheet. Repository modul lain buka sheet lewat sini.
 */
const SheetRepository = {
  _ss: null, // spreadsheet cukup dibuka sekali per request

  /** Buka spreadsheet tanpa pernah bikin baru (aman dipanggil dari web app). */
  spreadsheet() {
    if (SheetRepository._ss) return SheetRepository._ss;
    const id =
      CONFIG.SPREADSHEET_ID || PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('Spreadsheet belum di-setup. Jalankan setupSpreadsheet() dulu dari editor.');
    SheetRepository._ss = SpreadsheetApp.openById(id);
    return SheetRepository._ss;
  },

  /** Sheet berdasarkan nama, null kalau belum ada. */
  sheet(nama) {
    return SheetRepository.spreadsheet().getSheetByName(nama);
  },

  /**
   * Baca 1 sheet sebagai tabel { sh, h, rows }: h = header (huruf kecil), rows = semua isi (baris 0 = header).
   * Sheet belum ada / kolom wajib kurang → throw, pesannya pakai label sheet + saran.
   */
  tabel(nama, kolomWajib, label, saran) {
    saran = saran || 'Jalankan setupSpreadsheet() dulu dari editor.';
    const sh = SheetRepository.sheet(nama);
    if (!sh) throw new Error('Sheet ' + label + ' belum ada. ' + saran);
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    (kolomWajib || []).forEach((k) => {
      if (h.indexOf(k) < 0) throw new Error('Kolom "' + k + '" belum ada di sheet ' + label + '. ' + saran);
    });
    return { sh, h, rows };
  },

  /** Bikin sheet (kalau belum ada) + tulis header sesuai CONFIG. Dipakai setup & log baca. */
  siapkanSheet(ss, def) {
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
  },
};
