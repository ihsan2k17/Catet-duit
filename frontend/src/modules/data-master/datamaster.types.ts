/** Tipe data halaman Data Master. Bentuknya ngikut src/modules/data-master/datamaster.service.js */

export type KunciMaster = 'kodeSaham' | 'jenisReksadana' | 'produkReksadana' | 'jenisTransaksi';

/** 1 isi master. Kolom tambahan tergantung jenisnya. */
export interface IsiMaster {
  nama: string;
  keterangan: string;
  /** Dipakai berapa data lain (transaksi / produk) → nggak bisa dihapus */
  dipakai: number;
  produk?: number; // jenisReksadana: jumlah produk yang pakai jenis ini
  jenisReksadana?: string; // produkReksadana
  arah?: string; // jenisTransaksi: 'Masuk' / 'Keluar' / ''
  dipakaiReksadana?: number; // jenisTransaksi: dipakai transaksi reksadana → arah dikunci
}

/** getDataMaster(token) */
export type DataMaster = Record<KunciMaster, IsiMaster[]> & {
  bolehUbah: boolean;
  /** Sheet bermasalah (belum ada / kolom kurang) per jenis */
  galat?: Partial<Record<KunciMaster, string>>;
};

/** Yang dikirim ke simpanDataMaster(token, jenis, data). namaLama kosong = tambah baru. */
export interface DataSimpanMaster {
  namaLama: string;
  nama: string;
  keterangan: string;
  jenisReksadana?: string;
  arah?: string;
}
