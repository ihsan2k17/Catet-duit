/**
 * reksadana.repository.js — sheet "Reksadana Transaksi".
 */
const ReksadanaRepository = {
  tabel() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.REKSADANATRANSAKSI.name);
    if(!sh) throw new Error('Sheet ReksadanaTransaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    // Kolom yang wajib ada = headers di config/config.js (CONFIG.SHEETS.REKSADANATRANSAKSI)
    CONFIG.SHEETS.REKSADANATRANSAKSI.headers.forEach((k) => {
      if (h.indexOf(k) < 0) {
      throw new Error('Kolom "' + k + '" belum ada di sheet ReksadanaTransaksi. Jalankan setupSpreadsheet() dulu dari editor.');
      }
    })
    return {sh, h, rows};
  },

  /** Tambah 1 transaksi. trx = hasil tabel(), isi: { 'nama kolom': nilai } */
  tambah(trx, isi) {
    trx.sh.appendRow(Util.barisDariIsi(trx.h, isi));
  },

  /** Tambah banyak transaksi sekaligus di bawah baris terakhir yang kebaca di trx (upload Excel). */
  tambahBanyak(trx, daftarIsi) {
    const rows = daftarIsi.map((isi) => Util.barisDariIsi(trx.h, isi));
    trx.sh.getRange(trx.rows.length + 1, 1, rows.length, trx.h.length).setValues(rows); // 1x tulis
  },

  /** Tulis kolom keuntungan yang berubah aja (biasanya cuma sedikit baris). */
  tulisKeuntungan(sh, kol, list, keuntunganBaru) {
    const k = kol('keuntungan') + 1;
    list.forEach((item, i) => {
      if (Number(item.keuntungan) !== keuntunganBaru[i] || item.keuntunganKosong) {
        sh.getRange(item.baris, k).setValue(keuntunganBaru[i]);
      }
    });
  },

  /** Ganti nama portfolio di semua transaksi milik user. Balikin jumlah baris yang diganti. */
  gantiNamaPortfolio(username, lama, baru) {
    const trx = ReksadanaRepository.tabel();
    const kPortfolio = trx.h.indexOf('portfolio');
    const kUser = trx.h.indexOf('user');
    const n = trx.rows.length - 1;
    if (n < 1) return 0;
    let diganti = 0;
    const kolom = [];
    for (let r = 1; r < trx.rows.length; r++) {
      const b = trx.rows[r];
      let nilai = b[kPortfolio];
      if (String(b[kUser]).trim().toLowerCase() === username && String(nilai).trim() === lama) {
        nilai = baru;
        diganti++;
      }
      kolom.push([nilai]);
    }
    if (diganti) trx.sh.getRange(2, kPortfolio + 1, n, 1).setValues(kolom);
    return diganti;
  },

  /**
   * Semua transaksi reksadana yang tanggalnya valid, buat dashboard.
   * Tanggal udah jadi teks 'yyyy-MM-dd', pemilik = kolom user (huruf kecil). Sheet belum ada / kosong → [].
   */
  semuaRingkas() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.REKSADANATRANSAKSI.name);
    if (!sh || sh.getLastRow() < 2) return [];

    const data = sh.getDataRange().getValues();
    const h = data[0].map((x) => String(x).trim().toLowerCase());
    const ambil = Util.pembacaKolom(h);
    const hasil = [];
    for (let r = 1; r < data.length; r++) {
      const b = data[r];
      const tgl = ambil(b, 'tanggal');
      if (!Util.isTanggal(tgl)) continue;

      hasil.push({
        pemilik: String(ambil(b, 'user') || '').trim().toLowerCase(),
        tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        portfolio: String(ambil(b, 'portfolio') || '').trim(),
        jenisReksadana: String(ambil(b, 'jenis reksadana') || '').trim(),
        produkReksadana: String(ambil(b, 'produk reksadana') || '').trim(),
        jenisTransaksi: String(ambil(b, 'jenis transaksi') || '').trim(),
        jumlahUang: Number(ambil(b, 'jumlah uang')) || 0,
        jumlahUnit: Number(ambil(b, 'jumlah unit')) || 0,
        jumlahNav: Number(ambil(b, 'nav')) || 0,
        baris: r + 1, // nomor baris di sheet
      });
    }
    return hasil;
  },
};
