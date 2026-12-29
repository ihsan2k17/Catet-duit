/**
 * Semua request soal akun: setting publik, login, daftar, cek sesi, menu, logout.
 * Server: src/modules/auth/ (termasuk configPublik) & src/modules/menu/.
 */
import { panggil } from '@/shared/api/client';
import type { ConfigPublik, MenuItem, User } from '@/shared/types';
import type { HasilLogin } from './auth.types';

export const authService = {
  configPublik: () => panggil<ConfigPublik>('configPublik'),
  login: (email: string, password: string) => panggil<HasilLogin>('login', email, password),
  register: (email: string, password: string) => panggil<HasilLogin>('register', email, password),
  /** Token masih berlaku → data user, kalau nggak → null. */
  cekSesi: (token: string) => panggil<User | null>('cekSesi', token),
  menu: (token: string) => panggil<MenuItem[]>('ambilMenu', token),
  logout: (token: string) => panggil('logout', token),
};
