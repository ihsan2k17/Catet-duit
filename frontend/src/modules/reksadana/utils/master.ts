import type { MasterReksadana } from '../reksadana.types';

export const MASTER_KOSONG: MasterReksadana = { jenisTransaksi: [], jenisReksadana: [], produk: [], galat: [] };

/** Peringatan kalau master belum siap / kosong ('' kalau aman). */
export function cekMaster(master: MasterReksadana | null): string {
  if (!master) return 'Data master lagi dimuat, tunggu sebentar…';
  if (master.galat.length) return master.galat.join(' ');
  const kurang: string[] = [];
  if (!master.jenisTransaksi.length) kurang.push('Master Jenis Transaksi (isi jenis + kolom arah Masuk / Keluar)');
  if (!master.produk.length) kurang.push('Master Product Reksadana');
  if (kurang.length) return 'Sheet ' + kurang.join(' dan ') + ' masih kosong. Isi dulu di spreadsheet, terus buka ulang halaman ini.';
  return '';
}

/** 'Masuk' / 'Keluar' / '' dari nama jenis transaksi */
export function arahJenis(master: MasterReksadana | null, jenis: string): string {
  return master?.jenisTransaksi.find((j) => j.jenis === jenis)?.arah || '';
}
