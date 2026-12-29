/**
 * Periode buat ringkasan: '2026-12-10' (harian) | '2026-12' (bulanan) | '2026' (tahunan).
 * Dihitung pakai UTC biar nggak geser gara-gara zona waktu HP.
 */
export type Mode = 'harian' | 'bulanan' | 'tahunan';

/** Periode "hari ini" dari server, buat tiap mode. */
export interface Sekarang {
  harian: string;
  bulanan: string;
  tahunan: string;
}

export const NAMA_MODE: Record<Mode, string> = { harian: 'Harian', bulanan: 'Bulanan', tahunan: 'Tahunan' };

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function pecah(p: string) {
  const [y, m, d] = p.split('-').map(Number);
  return { y, m: m || 1, d: d || 1 };
}

function hariDari(y: number, m: number, d: number): string {
  return HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** 'Kamis, 17 Desember 2026' | 'Desember 2026' | '2026' */
export function labelPeriode(mode: Mode, p: string): string {
  const { y, m, d } = pecah(p);
  if (mode === 'harian') return hariDari(y, m, d) + ', ' + d + ' ' + BULAN[m - 1] + ' ' + y;
  if (mode === 'bulanan') return BULAN[m - 1] + ' ' + y;
  return String(y);
}

/** Label pendek buat baris rekap: 'Kam, 17 Des' (per hari) | 'Desember' (per bulan) */
export function labelPendek(p: string): string {
  const { y, m, d } = pecah(p);
  if (p.length === 10) return hariDari(y, m, d).slice(0, 3) + ', ' + d + ' ' + BULAN[m - 1].slice(0, 3);
  return BULAN[m - 1];
}

/** Maju / mundur 1 periode (arah +1 / -1). */
export function geserPeriode(mode: Mode, p: string, arah: number): string {
  const { y, m, d } = pecah(p);
  if (mode === 'harian') return new Date(Date.UTC(y, m - 1, d + arah)).toISOString().slice(0, 10);
  if (mode === 'bulanan') return new Date(Date.UTC(y, m - 1 + arah, 1)).toISOString().slice(0, 7);
  return String(y + arah);
}

/**
 * Pas ganti mode, periode ikut nyesuaiin: 17 Des 2026 → Desember 2026 → 2026.
 * Dari yang lebih kasar ke yang lebih halus (2026 → Harian): kalau tahun/bulan ini, pakai hari ini;
 * kalau bukan, pakai hari / bulan pertamanya.
 */
export function periodeUntukMode(p: string | null, baru: Mode, kini: Sekarang | null): string | null {
  if (!p || !kini) return null;
  if (baru === 'tahunan') return p.slice(0, 4);
  if (baru === 'bulanan') {
    if (p.length >= 7) return p.slice(0, 7);
    return kini.bulanan.indexOf(p) === 0 ? kini.bulanan : p + '-01';
  }
  if (p.length === 10) return p;
  if (kini.harian.indexOf(p) === 0) return kini.harian;
  return p.length === 7 ? p + '-01' : p + '-01-01';
}

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * 'yyyy-MM-dd' → 'Kam, 17 Des' (tahun ditulis kalau beda sama tahunIni, mis. 'Sen, 3 Mar 2025').
 * tahunIni boleh 'yyyy' atau tanggal lengkap.
 */
export function tanggalPendek(p: string, tahunIni = ''): string {
  const [y, m, d] = p.split('-').map(Number);
  if (!y || !m || !d) return p;
  const hari = HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()].slice(0, 3);
  return hari + ', ' + d + ' ' + BULAN_PENDEK[m - 1] + (p.slice(0, 4) === tahunIni.slice(0, 4) ? '' : ' ' + y);
}
