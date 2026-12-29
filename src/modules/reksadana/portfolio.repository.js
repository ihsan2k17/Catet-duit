/**
 * portfolio.repository.js — sheet "Master Portfolio" (tiap user punya portfolio reksadana sendiri).
 */
const PortfolioRepository = {
  tabel() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI.name);
    if (!sh) throw new Error('Sheet Master Portfolio belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    // Kolom yang wajib ada = headers di config/config.js (CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI)
    CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI.headers.forEach((k) => {
      if (h.indexOf(k) < 0) throw new Error('Kolom "' + k + '" belum ada di sheet Master Portfolio. Jalankan setupSpreadsheet() dulu dari editor.');
    });
    return { sh, h, rows };
  },

  /** Portfolio milik 1 user: [{ baris, portfolioId, portfolio, keterangan }], urut sesuai sheet. */
  milik(username) {
    const pf = PortfolioRepository.tabel();
    const kol = (k) => pf.h.indexOf(k);
    const hasil = [];
    for (let r = 1; r < pf.rows.length; r++) {
      const b = pf.rows[r];
      const nama = String(b[kol('portfolio')]).trim();
      if (!nama || String(b[kol('user')]).trim().toLowerCase() !== username) continue;
      hasil.push({
        baris: r + 1,
        portfolioId: String(b[kol('portfolio id')]).trim(),
        portfolio: nama,
        keterangan: String(b[kol('keterangan')]).trim()
      });
    }
    return hasil;
  },

  /** Tambah 1 portfolio. pf = hasil tabel(), isi: { 'nama kolom': nilai } */
  tambah(pf, isi) {
    pf.sh.appendRow(Util.barisDariIsi(pf.h, isi));
  },

  /** Tulis 1 sel. nomorBaris = baris di sheet (1 = header), kolom = index kolom (0 = A). */
  ubahSel(pf, nomorBaris, kolom, nilai) {
    pf.sh.getRange(nomorBaris, kolom + 1).setValue(nilai);
  },

  hapusBaris(nomorBaris) {
    PortfolioRepository.tabel().sh.deleteRow(nomorBaris);
  },
};
