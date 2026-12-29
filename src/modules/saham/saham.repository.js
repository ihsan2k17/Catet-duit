/**
 * saham.repository.js — sheet "Saham Transaksi".
 */
const SahamRepository = {
  tabel() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.SAHAMTRANSAKSI.name);
    if (!sh) throw new Error('Sheet SahamTransaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    ['tanggal', 'tahun', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'total harga dalam lot', 'ppn', 'wd','user']
      .forEach((k) => {
      if (h.indexOf(k) < 0) {
      throw new Error('Kolom "' + k + '" belum ada di sheet SahamTransaksi. Jalankan setupSpreadsheet() dulu dari editor.');
      }
    })
    return {sh, h, rows};
  },

  /** Object { 'nama kolom': nilai } → array 1 baris sesuai urutan header sheet. */
  baris(h, isi) {
    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => (baris[h.indexOf(k)] = isi[k]));
    return baris;
  },

  /** Tambah 1 transaksi. isi: { 'nama kolom': nilai } */
  tambah(isi) {
    const { sh, h } = SahamRepository.tabel();
    sh.appendRow(SahamRepository.baris(h, isi));
  },

  /** Tambah banyak transaksi sekaligus (upload Excel). */
  tambahBanyak(daftarIsi) {
    const { sh, h } = SahamRepository.tabel();
    const rows = daftarIsi.map((isi) => SahamRepository.baris(h, isi));
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, h.length).setValues(rows); // 1x tulis, jauh lebih cepet dari appendRow berkali-kali
  },

  /**
   * Semua transaksi saham yang tanggalnya valid & totalnya > 0, buat dashboard.
   * Tanggal udah jadi teks 'yyyy-MM-dd', pemilik = kolom user (huruf kecil). Sheet belum ada / kosong → [].
   */
  semuaRingkas() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.SAHAMTRANSAKSI.name);
    if (!sh || sh.getLastRow() < 2) return [];

    const data = sh.getDataRange().getValues();
    const h = data[0].map((x) => String(x).trim().toLowerCase());
    const ambil = Util.pembacaKolom(h);
    const hasil = [];
    for (let r = 1; r < data.length; r++) {
      const b = data[r];
      const tgl = ambil(b, 'tanggal');
      const jumlah = Number(ambil(b, 'total harga dalam lot'));
      const lot = Number(ambil(b, 'satuan lot'));
      if (!Util.isTanggal(tgl) || !(jumlah > 0)) continue;

      const dibuat = ambil(b, 'tanggal');
      hasil.push({
        pemilik: String(ambil(b, 'user') || '').trim().toLowerCase(),
        tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        jenisSaham: String(ambil(b, 'jenis saham') || ''),
        jenis: String(ambil(b, 'jenis') || 'Lainnya'),
        jumlah: jumlah,
        lot: lot,
        user: String(ambil(b, 'user') || ''),
        urut: Util.isTanggal(dibuat) ? dibuat.getTime() : 0,
        baris: r,
      });
    }
    return hasil;
  },
};
