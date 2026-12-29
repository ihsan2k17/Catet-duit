/** Request halaman Transaksi Reksadana. Server: src/modules/reksadana/reksadana.service.js */
import { panggilSesi } from '@/shared/api/client';
import type { FileKirim, HasilAksi, HasilUpload } from '@/shared/types';
import type {
  DataTransaksiReksadana,
  HasilPortfolio,
  HasilScreenshot,
  IsiPortfolio,
  KolomUploadReksadana,
  MasterReksadana,
  Portfolio,
} from './reksadana.types';

export const reksadanaService = {
  /** Daftar portfolio milik user yang login. */
  portfolio: () => panggilSesi<Portfolio[]>('getPortfolioReksadana'),
  /** Tambah (tanpa portfolioId) / ubah portfolio. */
  simpanPortfolio: (data: { portfolioId?: string; portfolio: string; keterangan: string }) => panggilSesi<HasilPortfolio>('simpanPortfolioReksadana', data),
  hapusPortfolio: (portfolioId: string) => panggilSesi<HasilAksi>('hapusPortfolioReksadana', portfolioId),

  /** Jenis transaksi (+ arah Masuk/Keluar), jenis reksadana, produk. */
  master: () => panggilSesi<MasterReksadana>('getMasterReksadana'),
  /** Riwayat + isi per produk 1 portfolio. */
  isi: (portfolioId: string) => panggilSesi<IsiPortfolio>('getDataReksadanaTransaksi', portfolioId),
  /** Simpan 1 transaksi. Error (mis. unit nggak cukup) dilempar sebagai Error. */
  simpan: (data: DataTransaksiReksadana) => panggilSesi<{ pesan: string }>('saveDataReksadanaTransaksi', data),
  upload: (portfolioId: string, file: FileKirim) => panggilSesi<HasilUpload<KolomUploadReksadana>>('uploadReksadanaTransaksi', portfolioId, file),
  /** Screenshot detail transaksi dari aplikasi reksadana → isian form. */
  bacaScreenshot: (portfolioId: string, file: FileKirim) => panggilSesi<HasilScreenshot>('bacaScreenshotReksadana', portfolioId, file),
};
