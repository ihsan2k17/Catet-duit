/** Tipe data halaman Transaksi Reksadana. Bentuknya ngikut src/modules/reksadana/reksadana.service.js */

/** getPortfolioReksadana(token) → 1 portfolio milik user */
export interface Portfolio {
  portfolioId: string;
  portfolio: string;
  keterangan: string;
  jumlahTransaksi?: number;
}

/** getMasterReksadana(token) */
export interface MasterReksadana {
  jenisTransaksi: { jenis: string; arah: 'Masuk' | 'Keluar' | '' | string }[];
  jenisReksadana: { jenisReksadana: string }[];
  produk: { produkReksadana: string; jenisReksadana: string }[];
  /** Alasan master gagal kebaca (mis. kolom belum ada) */
  galat: string[];
}

/** 1 baris riwayat di getDataReksadanaTransaksi */
export interface TransaksiReksadana {
  tanggal: string;
  tahun: number;
  jenisTransaksi: string;
  arah: string;
  jenisReksadana: string;
  produkReksadana: string;
  jumlahUang: number;
  nav: number;
  jumlahUnit: number;
  keuntungan: number | null; // cuma buat penjualan
}

/** Isi portfolio per produk */
export interface RingkasanProduk {
  produkReksadana: string;
  jenisReksadana: string;
  unit: number;
  modal: number;
  keuntungan: number;
  jumlahTransaksi: number;
}

/** getDataReksadanaTransaksi(token, portfolioId) */
export interface IsiPortfolio {
  portfolio: Portfolio;
  daftar: TransaksiReksadana[];
  ringkasan: RingkasanProduk[];
}

/** simpanPortfolioReksadana(token, data) */
export interface HasilPortfolio {
  ok: boolean;
  pesan: string;
  portfolio: Portfolio;
}

/** Yang dikirim ke saveDataReksadanaTransaksi(token, data) */
export interface DataTransaksiReksadana {
  portfolioId: string;
  tanggal: string;
  jenisTransaksi: string;
  jenisReksadana: string;
  produkReksadana: string;
  jumlahUang: number;
  nav: number;
  jumlahUnit: number; // 0 = dihitung server dari uang ÷ NAV
  bacaId: string;
}

/** bacaScreenshotReksadana(token, portfolioId, file) */
export interface HasilScreenshot {
  ok: boolean;
  pesan?: string;
  bacaId?: string;
  master?: MasterReksadana;
  jenisTransaksi?: string;
  jenisReksadana?: string;
  produkReksadana?: string;
  produkTeks?: string;
  tanggal?: string;
  jumlahUang?: number;
  nav?: number;
  jumlahUnit?: number;
  cocok?: boolean;
  navDihitung?: boolean;
  keuntunganAplikasi?: number | null;
  catatan?: string[];
  teks?: string;
}

/** 1 baris hasil upload Excel (kolom ngikut template) */
export interface KolomUploadReksadana {
  tanggal: string;
  jenisTransaksi: string;
  jenisReksadana: string;
  produkReksadana: string;
  jumlahUang: number | string;
  nav: number | string;
  jumlahUnit: number | string;
}
