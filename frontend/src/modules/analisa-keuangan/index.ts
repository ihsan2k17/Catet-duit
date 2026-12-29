import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/**
 * Halaman modul ini. Key = key menu di sheet menu (parent "analisakeuangan").
 * Halaman Analisa Keuangan juga bisa dibuka TANPA login (lihat HALAMAN_PUBLIK di app/routes.ts).
 */
export const halamanAnalisa: DaftarHalaman = {
  simulasidca: lazy(() => import('./pages/SimulasiDcaPage')),
  kreditkendaraan: lazy(() => import('./pages/KreditKendaraanPage')),
  simulasikpr: lazy(() => import('./pages/SimulasiKprPage')),
};

export { SUB_ANALISA } from './analisa.menu';
export { LayarPublik } from './components/LayarPublik';
export { PemicuAnalisa } from './components/PemicuAnalisa';
