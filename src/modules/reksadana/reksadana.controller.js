/**
 * reksadana.controller.js — aksi API halaman Reksadana Transaksi (key menu "reksadanatransaksi").
 */

const KEY_REKSADANA_TRANSAKSI = 'reksadanatransaksi';

const ReksadanaController = {
  /** Portfolio milik user yang login + jumlah transaksinya. */
  daftarPortfolio(token) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.daftarPortfolio(user);
  },

  /** data: { portfolioId?, portfolio, keterangan? }. portfolioId diisi = ubah. */
  simpanPortfolio(token, data) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.simpanPortfolio(user, data);
  },

  hapusPortfolio(token, portfolioId) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.hapusPortfolio(user, portfolioId);
  },

  /** Semua master buat halaman. Sheet yang gagal kebaca alasannya masuk ke galat (halaman tetap jalan). */
  master(token) {
    AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.master(false);
  },

  /** Riwayat transaksi + ringkasan per produk di 1 portfolio. */
  isiPortfolio(token, portfolioId) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.isiPortfolio(user, portfolioId);
  },

  /** data: { portfolioId, tanggal: 'yyyy-MM-dd', jenisTransaksi, jenisReksadana?, produkReksadana, jumlahUang, nav, jumlahUnit?, bacaId? } */
  simpan(token, data) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.simpan(user, data);
  },

  /** file: { nama, tipe, data (base64 tanpa "data:...;base64,") } */
  upload(token, portfolioId, file) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.upload(user, portfolioId, file);
  },

  bacaScreenshot(token, portfolioId, file) {
    const user = AuthService.wajibAkses(token, KEY_REKSADANA_TRANSAKSI);
    return ReksadanaService.bacaScreenshot(user, portfolioId, file);
  },
};
