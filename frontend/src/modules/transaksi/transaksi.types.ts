/** Tipe data halaman Transaksi. Bentuknya ngikut src/modules/transaksi/ (transaksi.service.js & struk.parser.js) */

export type TipeTransaksi = 'Pengeluaran' | 'Pemasukan';

/** infoFormTransaksi(token) */
export interface InfoForm {
  hariIni: string; // 'yyyy-MM-dd'
  kategori: Record<TipeTransaksi, string[]>;
  akun: string[]; // akun yang paling sering dipakai
}

/** 1 baris dari ambilTransaksiTerbaru(token) */
export interface Transaksi {
  id: string;
  tanggal: string; // 'yyyy-MM-dd'
  tipe: TipeTransaksi;
  kategori: string;
  jumlah: number;
  keterangan: string;
  akun: string;
  catatan: string;
  bolehUbah: boolean;
}

/** Yang dikirim ke simpanTransaksi(token, data). id null = transaksi baru. */
export interface DataTransaksi {
  id: string | null;
  tanggal: string;
  tipe: TipeTransaksi;
  kategori: string;
  jumlah: number;
  keterangan: string;
  akun: string;
  catatan: string;
  /** id hasil baca struk terakhir: server nyatet tebakan vs hasil akhir (Log Baca) */
  bacaId: string;
}

/** bacaStruk(token, file) */
export interface HasilBacaStruk {
  ok: boolean;
  pesan?: string;
  bacaId?: string;
  jumlah?: number;
  tanggal?: string;
  toko?: string;
  /** "+ Rp", gaji, dana masuk → Pemasukan. Server lama nggak ngirim ini → anggap Pengeluaran. */
  tipe?: TipeTransaksi;
  kategori?: string;
  kategoriDari?: 'riwayat' | 'model' | string;
  kategoriYakin?: number;
  teks?: string;
}
