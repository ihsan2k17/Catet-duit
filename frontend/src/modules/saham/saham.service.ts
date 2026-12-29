/** Request halaman Transaksi Saham. Server: src/server/SahamTransaksi.js */
import { errorSesiHabis, panggilSesi, pesanError } from '@/shared/api/client';
import type { FileKirim, HasilAksi, HasilUpload } from '@/shared/types';
import type { DataSaham, DataSimpanSaham, HasilScreenshotSaham, JenisTransaksi, KodeSaham, KolomUploadSaham, TransaksiSaham } from './saham.types';

export const sahamService = {
  riwayat: () => panggilSesi<TransaksiSaham[]>('getDataSahamTransaksi'),
  jenisTransaksi: () => panggilSesi<JenisTransaksi[]>('getJenisTransaksi'),
  kodeSaham: () => panggilSesi<KodeSaham[]>('getJenisSaham'),

  /**
   * Riwayat + master sekaligus. Master gagal kebaca → riwayat tetap tampil,
   * alasannya masuk `galat` (ditampilin di modal, tombol Simpan dikunci).
   */
  async semua(): Promise<DataSaham> {
    const galat: string[] = [];
    const master = <T,>(ambil: Promise<T[]>, nama: string) =>
      ambil.catch((err) => {
        if (errorSesiHabis(err)) throw err;
        galat.push(nama + ' belum kebaca: ' + pesanError(err));
        return [] as T[];
      });
    const [daftar, jenis, saham] = await Promise.all([
      sahamService.riwayat(),
      master(sahamService.jenisTransaksi(), 'Master Jenis Transaksi'),
      master(sahamService.kodeSaham(), 'Master Jenis Saham'),
    ]);
    return { daftar: daftar || [], jenis, saham, galat };
  },

  simpan: (data: DataSimpanSaham) => panggilSesi<HasilAksi>('saveDataSahamTransaksi', data),
  upload: (file: FileKirim) => panggilSesi<HasilUpload<KolomUploadSaham>>('uploadSahamTransaksi', file),
  /** Screenshot detail order aplikasi sekuritas → isian form. */
  bacaScreenshot: (file: FileKirim) => panggilSesi<HasilScreenshotSaham>('bacaScreenshotSaham', file),
};
