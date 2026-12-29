/** Request halaman Kelola User (admin). Server: src/modules/user/user.service.js */
import { panggilSesi } from '@/shared/api/client';
import type { HasilAksi } from '@/shared/types';
import type { PerubahanUser, UserAdmin } from './kelolauser.types';

export const kelolaUserService = {
  async semua(): Promise<{ users: UserAdmin[]; roles: string[] }> {
    const [users, roles] = await Promise.all([panggilSesi<UserAdmin[]>('ManageUsers'), panggilSesi<string[]>('DaftarRole')]);
    return { users: users || [], roles: roles || [] };
  },
  ubah: (email: string, perubahan: PerubahanUser) => panggilSesi<HasilAksi>('ChangeUser', email, perubahan),
};
