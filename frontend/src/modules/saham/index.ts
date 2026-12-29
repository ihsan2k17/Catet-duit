import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu. */
export const halamanSaham: DaftarHalaman = {
  sahamtransaksi: lazy(() => import('./pages/SahamPage')),
};
