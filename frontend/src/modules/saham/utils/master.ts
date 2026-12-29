import type { JenisTransaksi, KodeSaham } from '../saham.types';

/** Aturan BEI: 1 lot = 100 lembar */
export const LEMBAR_PER_LOT = 100;

/** Peringatan kalau master belum kebaca / masih kosong ('' kalau aman). */
export function cekMaster(jenis: JenisTransaksi[] | null, saham: KodeSaham[] | null, galat: string[]): string {
  if (!jenis || !saham) return 'Data master lagi dimuat, tunggu sebentar…';
  if (galat.length) return galat.join(' ');
  const kurang: string[] = [];
  if (!jenis.length) kurang.push('Master Jenis Transaksi');
  if (!saham.length) kurang.push('Master Jenis Saham');
  return kurang.length ? 'Sheet ' + kurang.join(' dan ') + ' masih kosong. Isi dulu di spreadsheet, terus buka ulang halaman ini.' : '';
}

/** jenis → 'Masuk' / 'Keluar' / '' (jenis dobel di master → yang paling atas yang dipakai) */
export function petaArah(jenis: JenisTransaksi[]): Record<string, string> {
  const peta: Record<string, string> = {};
  for (const j of jenis) {
    if (j.jenis in peta) continue;
    const arah = String(j.arah || '').trim().toLowerCase();
    peta[j.jenis] = arah === 'masuk' ? 'Masuk' : arah === 'keluar' ? 'Keluar' : '';
  }
  return peta;
}

export const tanda = (arah: string) => (arah === 'Masuk' ? '+' : arah === 'Keluar' ? '−' : '');

/**
 * Rapihin kode saham yang diketik:
 *  - ada di master (ejaan persis / beda huruf besar-kecil) → pakai ejaan master
 *  - nggak ada di master → huruf besar semua (aturan umum kode saham)
 */
export function rapihinKode(teks: string, saham: KodeSaham[]): string {
  const t = String(teks || '').trim();
  if (!t) return '';
  const persis = saham.find((s) => s.jenisSaham === t);
  if (persis) return persis.jenisSaham;
  const mirip = saham.find((s) => s.jenisSaham.toUpperCase() === t.toUpperCase());
  return mirip ? mirip.jenisSaham : t.toUpperCase();
}
