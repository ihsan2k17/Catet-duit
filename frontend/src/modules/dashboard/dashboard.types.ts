import type { Mode, Sekarang } from '@/shared/utils/periode';

/** Bagian yang sama di ketiga balikan dashboard. */
export interface DataPeriode {
  mode: Mode;
  periode: string;
  sekarang: Sekarang;
}

/** Baris rekap per hari / per bulan (mode bulanan / tahunan). */
export interface RekapTransaksi {
  periode: string;
  keluar: number;
  masuk: number;
  jumlah: number;
}

/** ambilDashboard (DashboardService.transaksi) */
export interface DataTransaksi extends DataPeriode {
  totalKeluar: number;
  totalMasuk: number;
  jumlahTransaksi: number;
  perKategori: { kategori: string; total: number }[];
  /** harian: daftar transaksi; bulanan/tahunan: rekap */
  log: Array<LogTransaksi | RekapTransaksi>;
}
export interface LogTransaksi {
  keterangan: string;
  kategori: string;
  tipe: string;
  jumlah: number;
  akun: string;
}

/** AmbilDashboardSaham (DashboardService.saham) */
export interface DataSaham extends DataPeriode {
  adaRiwayat: boolean;
  totalPembelian: number;
  totalPenjualan: number;
  jumlahTransaksi: number;
  perJenis: { jenisSaham: string; totalLot: number }[];
}

/** ambilDashboardReksadana (DashboardService.reksadana) */
export interface DataReksadana extends DataPeriode {
  adaRiwayat: boolean;
  totalPembelian: number;
  totalPenjualan: number;
  jumlahTransaksi: number;
  log: Array<LogReksadana | RekapReksadana>;
  totalModal: number;
  perPortfolio: KelompokModal[];
  perJenis: KelompokModal[];
  perProduk: ProdukReksadana[];
}
export interface LogReksadana {
  jenisTransaksi: string;
  arah: string;
  portfolio: string;
  jenisReksadana: string;
  produkReksadana: string;
  jumlahUang: number;
  jumlahUnit: number;
  nav: number;
}
export interface RekapReksadana {
  periode: string;
  pembelian: number;
  penjualan: number;
  jumlah: number;
}
export interface KelompokModal {
  nama: string;
  modal: number;
  produk: string[];
}
export interface ProdukReksadana {
  portfolio: string;
  produkReksadana: string;
  jenisReksadana: string;
  unit: number;
  modal: number;
  hargaRataRata: number;
  keuntungan: number;
  jumlahTransaksi: number;
}

/** Props yang sama buat ketiga bagian ringkasan. */
export interface PropsBagian<T> {
  mode: Mode;
  periode: string | null;
  onGeser: (arah: number) => void;
  /** Pindah ke mode + periode lain (klik baris rekap). */
  onBuka: (mode: Mode, periode: string) => void;
  /** Data baru dateng (buat nyimpen periode yang dipilih server + "sekarang"). */
  onData: (res: T) => void;
}
