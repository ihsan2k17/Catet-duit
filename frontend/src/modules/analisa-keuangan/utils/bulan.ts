/**
 * Bulan buat simulasi. "Nomor bulan" = tahun × 12 + bulan (0 = Jan … 11 = Des): gampang ditambah / dibandingin.
 */
export const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Isian bulan di form: bulan 0–11 + tahun (teks, biar bisa diketik bebas). */
export interface NilaiBulan {
  bulan: number;
  tahun: string;
}

export function nomorBulanIni(): number {
  const kini = new Date();
  return kini.getFullYear() * 12 + kini.getMonth();
}

export function dariNomor(nomor: number): NilaiBulan {
  return { bulan: nomor % 12, tahun: String(Math.floor(nomor / 12)) };
}

/** Isian → nomor bulan, atau null kalau tahunnya ngaco. */
export function keNomor(v: NilaiBulan): number | null {
  const t = v.tahun.trim();
  if (!/^\d{4}$/.test(t) || Number(t) < 1900 || Number(t) > 2200) return null;
  return Number(t) * 12 + v.bulan;
}

/** Nomor bulan → 'yyyy-MM' (format yang diminta server). */
export function keYyyyMm(nomor: number): string {
  return Math.floor(nomor / 12) + '-' + String((nomor % 12) + 1).padStart(2, '0');
}

/** 'MM-yyyy' dari server → 'Jan 2026' */
export function labelBulan(teks: string): string {
  const [m, y] = String(teks).split('-');
  return NAMA_BULAN[Number(m) - 1] + ' ' + y;
}

/** 'dd-MM-yyyy' dari server → '31 Jan 2027' */
export function labelTanggal(teks: string): string {
  const [d, m, y] = String(teks).split('-');
  return Number(d) + ' ' + NAMA_BULAN[Number(m) - 1] + ' ' + y;
}

/** Hari ini tapi bulan depan, format kotak tanggal ('yyyy-mm-dd'). 31 Jan → 28/29 Feb. */
export function tanggalBulanDepan(): string {
  const kini = new Date();
  const tahun = kini.getFullYear() + (kini.getMonth() === 11 ? 1 : 0);
  const bulan = (kini.getMonth() + 1) % 12;
  const hariTerakhir = new Date(tahun, bulan + 1, 0).getDate();
  const hari = Math.min(kini.getDate(), hariTerakhir);
  return tahun + '-' + String(bulan + 1).padStart(2, '0') + '-' + String(hari).padStart(2, '0');
}
