/** Request halaman Kelola Menu. Server: src/modules/menu/menu.service.js */
import { panggilSesi } from '@/shared/api/client';
import type { HasilAksi } from '@/shared/types';
import type { DaftarMenuAdmin, DataMenu } from './kelolamenu.types';

export const kelolaMenuService = {
  /** Semua menu (termasuk yang nonaktif) + daftar role. */
  daftar: () => panggilSesi<DaftarMenuAdmin>('DaftarMenu'),
  tambah: (data: DataMenu) => panggilSesi<HasilAksi>('TambahMenu', data),
  ubah: (key: string, data: DataMenu) => panggilSesi<HasilAksi>('UbahMenu', key, data),
};
