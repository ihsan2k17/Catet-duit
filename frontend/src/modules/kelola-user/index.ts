import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu (camelCase, sama kayak di ManageUser.js). */
export const halamanKelolaUser: DaftarHalaman = {
  manageUser: lazy(() => import('./pages/KelolaUserPage')),
};
