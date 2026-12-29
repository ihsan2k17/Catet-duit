/**
 * user.controller.js — aksi API halaman Kelola User. Khusus admin.
 */

const KEY_KELOLA_USER = 'manageUser';
const PESAN_BUKAN_ADMIN_USER = 'Hanya admin yang bisa mengelola user.';

const UserController = {
  daftar(token) {
    AuthService.wajibAdmin(token, KEY_KELOLA_USER, PESAN_BUKAN_ADMIN_USER);
    return UserService.daftar();
  },

  daftarRole(token) {
    AuthService.wajibAdmin(token, KEY_KELOLA_USER, PESAN_BUKAN_ADMIN_USER);
    return UserService.daftarRole();
  },

  ubah(token, email, perubahan) {
    const admin = AuthService.wajibAdmin(token, KEY_KELOLA_USER, PESAN_BUKAN_ADMIN_USER);
    return UserService.ubah(admin, email, perubahan);
  },
};
