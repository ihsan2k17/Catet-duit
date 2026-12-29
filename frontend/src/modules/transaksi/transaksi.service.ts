/** Request halaman Transaksi. Server: src/server/Transaksi.js, Struk.js */
import { panggilSesi } from '@/shared/api/client';
import type { FileKirim, HasilAksi } from '@/shared/types';
import type { DataTransaksi, HasilBacaStruk, InfoForm, Transaksi } from './transaksi.types';

export const transaksiService = {
  /** Daftar kategori, akun yang sering dipakai, tanggal hari ini. */
  infoForm: () => panggilSesi<InfoForm>('infoFormTransaksi'),
  /** 50 transaksi terakhir. */
  terbaru: () => panggilSesi<Transaksi[]>('ambilTransaksiTerbaru'),
  simpan: (data: DataTransaksi) => panggilSesi<HasilAksi>('simpanTransaksi', data),
  hapus: (id: string) => panggilSesi<HasilAksi>('hapusTransaksi', id),
  /** Foto / PDF struk → jumlah, tanggal, toko, tebakan kategori. */
  bacaStruk: (file: FileKirim) => panggilSesi<HasilBacaStruk>('bacaStruk', file),
};
