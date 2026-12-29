/**
 * transaksi.controller.js — aksi API halaman Transaksi (key menu "transaksi").
 */

const KEY_TRANSAKSI = 'transaksi';

const TransaksiController = {
  /** Data buat ngisi form: kategori per tipe, akun yang pernah dipakai, tanggal hari ini. */
  infoForm(token) {
    const user = AuthService.wajibAkses(token, KEY_TRANSAKSI);
    return TransaksiService.infoForm(user);
  },

  terbaru(token) {
    const user = AuthService.wajibAkses(token, KEY_TRANSAKSI);
    return TransaksiService.terbaru(user);
  },

  /** data: { id?, tanggal: 'yyyy-MM-dd', tipe, kategori, jumlah, keterangan?, akun?, catatan?, bacaId? }. id ada = ubah. */
  simpan(token, data) {
    const user = AuthService.wajibAkses(token, KEY_TRANSAKSI);
    return TransaksiService.simpan(user, data);
  },

  hapus(token, id) {
    const user = AuthService.wajibAkses(token, KEY_TRANSAKSI);
    return TransaksiService.hapus(user, id);
  },

  /** file: { nama, tipe, data (base64 tanpa "data:...;base64,") } */
  bacaStruk(token, file) {
    const user = AuthService.wajibAkses(token, KEY_TRANSAKSI);
    return StrukService.baca(user, file);
  },
};
