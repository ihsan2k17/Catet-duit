import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu (camelCase, sama kayak di ManageMenu.js). */
export const halamanKelolaMenu: DaftarHalaman = {
  manageMenu: lazy(() => import('./pages/KelolaMenuPage')),
};
