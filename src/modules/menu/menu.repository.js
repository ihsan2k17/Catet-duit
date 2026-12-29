/**
 * menu.repository.js — sheet "menu" (key | label | icon | role | urutan | aktif | parent).
 */
const MenuRepository = {
  /** Semua isi sheet menu (baris 0 = header), atau null kalau sheet belum ada / masih kosong. */
  semuaBaris() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.MENU.name);
    if (!sh || sh.getLastRow() < 2) return null;
    return sh.getDataRange().getValues();
  },

  /** { sh, data, kol } + cek semua kolom ada (buat Kelola Menu). */
  tabel() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.MENU.name);
    if (!sh) throw new Error('Sheet menu belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const data = sh.getDataRange().getValues();
    const h = data[0].map((x) => String(x).trim().toLowerCase());
    const kol = {};
    KOLOM_MENU.forEach((k) => {
      kol[k] = h.indexOf(k);
      if (kol[k] < 0) throw new Error('Kolom "' + k + '" belum ada di sheet menu. Jalankan setupSpreadsheet() dulu dari editor.');
    });
    return { sh, data, kol };
  },

  tambah(t, baris) {
    t.sh.appendRow(baris);
  },

  /** Tulis 1 sel. nomorBaris = baris di sheet (1 = header), kolom = index kolom (0 = A). */
  ubahSel(t, nomorBaris, kolom, nilai) {
    t.sh.getRange(nomorBaris, kolom + 1).setValue(nilai);
  },
};
