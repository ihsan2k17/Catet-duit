/**
 * dashboard.controller.js — aksi API halaman Dashboard (key menu "dashboard").
 * mode: 'harian' | 'bulanan' | 'tahunan', periode: '2026-12-10' | '2026-12' | '2026' (kosong = periode sekarang)
 */

const KEY_DASHBOARD = 'dashboard';

const DashboardController = {
  transaksi(token, mode, periode) {
    const user = AuthService.wajibAkses(token, KEY_DASHBOARD);
    return DashboardService.transaksi(user, mode, periode);
  },

  saham(token, mode, periode) {
    const user = AuthService.wajibAkses(token, KEY_DASHBOARD);
    return DashboardService.saham(user, mode, periode);
  },

  reksadana(token, mode, periode) {
    const user = AuthService.wajibAkses(token, KEY_DASHBOARD);
    return DashboardService.reksadana(user, mode, periode);
  },
};
