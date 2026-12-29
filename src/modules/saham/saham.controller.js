/**
 * saham.controller.js — aksi API halaman Saham (key menu "sahamtransaksi").
 */

const KEY_SAHAM_TRANSAKSI = 'sahamtransaksi';

const SahamController = {
  riwayat(token) {
    const user = AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.riwayat(user);
  },

  /** Isi Master Jenis Transaksi. jenis diisi → cuma jenis itu. */
  jenisTransaksi(token, jenis) {
    AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.jenisTransaksi(jenis);
  },

  /** Isi Master Jenis Saham. kode diisi → kode itu aja. */
  kodeSaham(token, kode) {
    AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.kodeSaham(kode);
  },

  /** data: { tanggal: 'yyyy-MM-dd', jenis, rekeningDanaNasabah, jenisSaham, satuanLot, hargaPerLembar, ppn?, wd?, bacaId? } */
  simpan(token, data) {
    const user = AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.simpan(user, data);
  },

  /** file: { nama, tipe, data (base64 tanpa "data:...;base64,") } */
  upload(token, file) {
    const user = AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.upload(user, file);
  },

  bacaScreenshot(token, file) {
    const user = AuthService.wajibAkses(token, KEY_SAHAM_TRANSAKSI);
    return SahamService.bacaScreenshot(user, file);
  },
};
