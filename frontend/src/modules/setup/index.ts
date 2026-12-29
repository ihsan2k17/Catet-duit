import { lazy } from 'react';
import type { DaftarHalaman } from '@/app/routes';

/** Halaman modul ini. Key = key menu di sheet menu (sama kayak KEY_SETUP di setup.controller.js). */
export const halamanSetup: DaftarHalaman = {
  setup: lazy(() => import('./pages/SetupPage')),
};
