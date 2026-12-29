import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu. */
export const halamanDashboard: DaftarHalaman = {
  dashboard: lazy(() => import('./pages/DashboardPage')),
};
