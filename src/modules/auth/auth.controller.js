/**
 * auth.controller.js — aksi API tanpa login: setting publik, login, daftar, cek sesi, logout.
 *
 * Nambah user dari sheet:
 *   1. Isi baris baru di sheet users: email, password (teks biasa), role, centang isactive.
 *   2. Jalankan hashPasswordBaru() dari editor → password langsung diganti jadi hash.
 */
const AuthController = {
  configPublik() {
    return AuthService.configPublik();
  },

  login(email, password) {
    return AuthService.login(email, password);
  },

  register(email, password) {
    return AuthService.register(email, password);
  },

  cekSesi(token) {
    return AuthService.cekSesi(token);
  },

  logout(token) {
    AuthService.logout(token);
  },
};

/* Dijalankan dari editor Apps Script (pilih di dropdown Run) */

/** Ganti semua password teks biasa di sheet users jadi hash. */
function hashPasswordBaru() {
  AuthService.hanyaPemilik();
  const jumlah = AuthService.hashSemuaPasswordBaru();
  console.log(jumlah + ' password di-hash.');
}
