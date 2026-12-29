import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu. */
export const halamanReksadana: DaftarHalaman = {
  reksadanatransaksi: lazy(() => import('./pages/ReksadanaPage')),
};
