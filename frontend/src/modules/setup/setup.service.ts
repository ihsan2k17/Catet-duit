/** Request halaman Setup (admin). Server: src/server/SetupWeb.js (manggil fungsi di Setup.js) */
import { panggilSesi } from '@/shared/api/client';
import type { HasilSetup, RencanaSetup } from './setup.types';

export const setupService = {
  cek: () => panggilSesi<RencanaSetup>('cekSetup'),
  /** Sama kayak jalanin setupSpreadsheet() dari editor. Bisa sampai 1 menit. */
  jalankan: () => panggilSesi<HasilSetup>('jalankanSetupWeb'),
};
