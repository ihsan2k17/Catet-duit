import type { User } from '@/shared/types';

/** Balikan login() (Auth.js) / register() (Register.js) */
export interface HasilLogin {
  ok: boolean;
  pesan?: string;
  token?: string;
  user?: User;
}
