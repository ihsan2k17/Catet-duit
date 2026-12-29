import type { KeySkemaKpr } from './analisa.types';

/**
 * Daftar alat Analisa Keuangan. Dipakai di popup halaman login (tanpa login) & judul layar publik.
 * Alat baru: tambahin 1 baris di sini + halamannya di index.ts.
 * Buat yang udah login, tambahin juga di Kelola Menu dengan parent "analisakeuangan".
 */
export interface SubAnalisa {
  key: string;
  label: string;
  ikon: string;
  ket: string;
}

export const SUB_ANALISA: SubAnalisa[] = [
  { key: 'simulasidca', label: 'Simulasi DCA', ikon: '📈', ket: 'Investasi rutin tiap bulan, nominal bisa beda per periode.' },
  { key: 'kreditkendaraan', label: 'Cek Bunga Kredit Kendaraan', ikon: '🚗', ket: 'Dari cicilan yang ditawarin leasing, kelihatan bunganya berapa.' },
  { key: 'simulasikpr', label: 'Simulasi KPR', ikon: '🏡', ket: 'Cicilan rumah: KPR konvensional, syariah, subsidi, atau in-house.' },
];

export interface SkemaKpr {
  key: KeySkemaKpr;
  label: string;
  ikon: string;
  ket: string;
}

export const SKEMA_KPR: SkemaKpr[] = [
  { key: 'konvensional', label: 'KPR Konvensional', ikon: '🏦', ket: 'Bunga fixed di awal (bisa berjenjang), terus floating ngikut bunga bank.' },
  { key: 'syariah', label: 'KPR Syariah', ikon: '🕌', ket: 'Akad murabahah: margin dikunci dari awal, cicilan sama sampai lunas.' },
  { key: 'subsidi', label: 'KPR Subsidi (FLPP / Tapera)', ikon: '🏠', ket: 'Bunga kecil & fixed sampai lunas, buat yang memenuhi syarat program.' },
  { key: 'inhouse', label: 'Cicilan Bertahap / In-House', ikon: '🤝', ket: 'Bayar langsung ke developer, biasanya tenor pendek & bunga flat (atau 0%).' },
];

/* Batas & angka awal. Batas sama kayak di AnalisaKeuangan.js */
export const DCA_MAKS_BULAN = 600; // DCA_MAKS_BULAN
export const KKB_MAKS_TAHUN = 10; // KKB_MAKS_TAHUN
export const KPR_MAKS_TAHUN = 30; // KPR_MAKS_TAHUN
/** Angka awal "perkiraan bunga flat" kredit kendaraan. Cuma titik awal buat nebak cicilan, BUKAN data bunga pasar. */
export const BUNGA_TEBAKAN_AWAL = 5;
export const TENOR_AWAL_KPR = 15;
export const TENOR_AWAL_INHOUSE = 3;
export const BUNGA_SUBSIDI_AWAL = 5;
