import { createContext, useContext } from 'react';
import type { MenuItem, User } from '@/shared/types';

/**
 * Data sesi yang bisa dipakai semua halaman setelah login:
 *   const { user, menu, keluar } = useSesi();
 * Token nggak perlu diambil di halaman: service otomatis nempelin (shared/api/client.ts → panggilSesi).
 */
export interface IsiSesi {
  user: User;
  menu: MenuItem[];
  /** Logout. pesan (opsional) ditampilin di layar login. */
  keluar: (pesan?: string) => void;
  /** Ambil ulang menu dari server (sidebar / drawer / bottom bar ikut berubah), mis. abis Kelola Menu. */
  muatUlangMenu: () => Promise<void>;
  /** Halaman dengan key ini udah ada di versi React? (app/routes.ts) */
  halamanAda: (key: string) => boolean;
}

export const SesiContext = createContext<IsiSesi | null>(null);

export function useSesi(): IsiSesi {
  const isi = useContext(SesiContext);
  if (!isi) throw new Error('useSesi() cuma bisa dipakai di dalam layar app (setelah login).');
  return isi;
}
