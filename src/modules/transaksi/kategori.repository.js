/**
 * kategori.repository.js — sheet "Kategori" (Kategori | Tipe).
 */
const KategoriRepository = {
  /** { Pengeluaran: [...], Pemasukan: [...] } dari sheet Kategori. */
  daftar() {
    const hasil = {};
    CONFIG.TIPE.forEach((t) => (hasil[t] = []));
    const sh = SheetRepository.sheet(CONFIG.SHEETS.KATEGORI.name);
    if (!sh || sh.getLastRow() < 2) return hasil;
    sh.getRange(2, 1, sh.getLastRow() - 1, 2)
      .getValues()
      .forEach(([k, t]) => {
        k = String(k).trim();
        t = String(t).trim();
        if (k && hasil[t] && !hasil[t].includes(k)) hasil[t].push(k);
      });
    return hasil;
  },

  /** Semua isi sheet Kategori (baris 0 = header). Dipakai data contoh. */
  semuaBaris() {
    return SheetRepository.sheet(CONFIG.SHEETS.KATEGORI.name).getDataRange().getValues();
  },
};
