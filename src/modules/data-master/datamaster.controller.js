/**
 * datamaster.controller.js — aksi API halaman Data Master (key menu "datamaster").
 * jenis: 'kodeSaham' | 'jenisReksadana' | 'produkReksadana' | 'jenisTransaksi'
 */

const KEY_DATA_MASTER = 'datamaster';
const PESAN_BUKAN_ADMIN_MASTER = 'Cuma admin yang boleh ngubah data master.';

const DataMasterController = {
  /** Isi semua master + berapa kali tiap isinya dipakai. Semua role yang punya menunya boleh lihat. */
  semua(token) {
    const user = AuthService.wajibAkses(token, KEY_DATA_MASTER);
    return DataMasterService.semua(user);
  },

  /** data: { namaLama?, nama, keterangan?, jenisReksadana? (produk), arah? (jenis transaksi) }. namaLama diisi = ubah. */
  simpan(token, jenis, data) {
    AuthService.wajibAdmin(token, KEY_DATA_MASTER, PESAN_BUKAN_ADMIN_MASTER);
    return DataMasterService.simpan(jenis, data);
  },

  hapus(token, jenis, nama) {
    AuthService.wajibAdmin(token, KEY_DATA_MASTER, PESAN_BUKAN_ADMIN_MASTER);
    return DataMasterService.hapus(jenis, nama);
  },
};
