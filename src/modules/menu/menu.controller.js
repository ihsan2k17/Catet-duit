/**
 * menu.controller.js — aksi API menu: menu buat user yang login, dan halaman Kelola Menu (khusus admin).
 */

const PESAN_BUKAN_ADMIN_MENU = 'Hanya admin yang bisa mengelola menu.';

const MenuController = {
  /** Menu buat sidebar / drawer / bottom bar (sesuai role user yang login). */
  ambil(token) {
    const user = AuthService.wajibLogin(token);
    return MenuService.menuUntukRole(user.role);
  },

  /** Semua menu (termasuk yang nonaktif) + daftar role, buat halaman Kelola Menu. */
  daftar(token) {
    AuthService.wajibAdmin(token, KEY_KELOLA_MENU, PESAN_BUKAN_ADMIN_MENU);
    return MenuService.daftarAdmin();
  },

  /** data: { key, label, icon?, role?: [], urutan?, aktif?, parent? } */
  tambah(token, data) {
    const admin = AuthService.wajibAdmin(token, KEY_KELOLA_MENU, PESAN_BUKAN_ADMIN_MENU);
    return MenuService.tambah(admin, data);
  },

  /** Key nggak bisa diubah. perubahan: { label?, icon?, role?, urutan?, aktif?, parent? } */
  ubah(token, key, perubahan) {
    const admin = AuthService.wajibAdmin(token, KEY_KELOLA_MENU, PESAN_BUKAN_ADMIN_MENU);
    return MenuService.ubah(admin, key, perubahan);
  },
};
