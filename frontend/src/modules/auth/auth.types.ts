import type { User } from '@/shared/types';

/** Balikan login / register (AuthService di server) */
export interface HasilLogin {
  ok: boolean;
  pesan?: string;
  token?: string;
  user?: User;
}
