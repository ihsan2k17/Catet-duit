/**
 * Format angka buat tampilan. Pemformat dibikin SEKALI terus dipakai ulang
 * (toLocaleString bikin pemformat baru tiap dipanggil → berat kalau ribuan kali).
 */
const ANGKA = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const PERSEN = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function rp(n: number): string {
  return 'Rp ' + ANGKA.format(Math.round(n));
}

export function angka(n: number): string {
  return ANGKA.format(n);
}

export function persen(n: number): string {
  return PERSEN.format(n) + '%';
}

const DESIMAL = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 });

/** Angka dengan sampai 4 angka di belakang koma (unit reksadana, NAV). */
export function desimal(n: number): string {
  return DESIMAL.format(n);
}

/** Teks angka desimal ('5', '5,5', '6.32') → angka. Kosong / ngaco → null. */
export function bacaDesimal(teks: string): number | null {
  const t = String(teks).trim().replace(',', '.');
  if (t === '' || !isFinite(Number(t))) return null;
  return Number(t);
}

/**
 * Angka format Indonesia yang bisa desimal (NAV, unit): titik = ribuan, koma = desimal.
 * "1.234,5678" → 1234.5678   "1234,5" → 1234.5   "1.250.000" → 1250000   "1234.5678" → 1234.5678
 * Kosong → 0, ngaco → NaN. Aturannya sama kayak TeksUtil.angkaDesimalDariSel di server.
 */
export function angkaIndonesia(teks: string): number {
  const s = String(teks || '').replace(/rp/gi, '').replace(/\s/g, '');
  if (!s) return 0;
  if (!/^[\d.,]+$/.test(s)) return NaN;
  if (s.indexOf(',') >= 0) {
    if (s.lastIndexOf('.') > s.lastIndexOf(',')) return Number(s.replace(/,/g, '')); // 1,234.56 (format Inggris)
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  const bagian = s.split('.');
  const semuaTigaAngka = bagian.length > 1 && bagian.slice(1).every((b) => /^\d{3}$/.test(b));
  if (semuaTigaAngka) return Number(s.replace(/\./g, '')); // 1.250.000 = ribuan
  if (bagian.length > 2) return Number(bagian.slice(0, -1).join('') + '.' + bagian[bagian.length - 1]);
  return Number(s);
}
