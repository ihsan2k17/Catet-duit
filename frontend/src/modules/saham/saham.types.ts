/** Tipe data halaman Transaksi Saham. Bentuknya ngikut src/modules/saham/saham.service.js */

/** 1 baris riwayat dari getDataSahamTransaksi(token) */
export interface TransaksiSaham {
  tanggal: string;
  tahun: number;
  jenis: string;
  rekeningDanaNasabah: string;
  jenisSaham: string;
  satuanLot: number;
  hargaPerLembar: number;
  totalHargaDalamLot: number;
  ppn: number;
  wd: number;
}

/** Master Jenis Transaksi (getJenisTransaksi): arah Masuk / Keluar */
export interface JenisTransaksi {
  jenisId?: string;
  jenis: string;
  arah?: string;
  keterangan?: string;
}

/** Master Jenis Saham (getJenisSaham) */
export interface KodeSaham {
  jenisSaham: string;
  keterangan: string;
}

/** Semua data halaman sekaligus. galat = alasan master gagal kebaca (riwayat tetap tampil). */
export interface DataSaham {
  daftar: TransaksiSaham[];
  jenis: JenisTransaksi[];
  saham: KodeSaham[];
  galat: string[];
}

/** Yang dikirim ke saveDataSahamTransaksi(token, data) */
export interface DataSimpanSaham {
  tanggal: string;
  jenis: string;
  rekeningDanaNasabah: string;
  jenisSaham: string;
  satuanLot: number;
  hargaPerLembar: number;
  ppn: number;
  bacaId: string;
}

/** bacaScreenshotSaham(token, file) */
export interface HasilScreenshotSaham {
  ok: boolean;
  pesan?: string;
  bacaId?: string;
  daftarJenis?: JenisTransaksi[];
  daftarSaham?: KodeSaham[];
  kode?: string;
  kodeDiMaster?: boolean;
  jenis?: string;
  tanggal?: string;
  lot?: number;
  harga?: number;
  fee?: number;
  cocok?: boolean;
  catatan?: string[];
  teks?: string;
}

/** 1 baris hasil upload Excel (kolom ngikut template) */
export interface KolomUploadSaham {
  tanggal: string;
  jenis: string;
  rekeningDanaNasabah: string;
  jenisSaham: string;
  satuanLot: number | string;
  hargaPerLembar: number | string;
  ppn: number | string;
}
