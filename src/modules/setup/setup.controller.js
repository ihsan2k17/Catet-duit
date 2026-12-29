/**
 * setup.controller.js — halaman Setup (khusus admin): jalanin setup dari web, tanpa buka editor Apps Script.
 * Tambahin menunya lewat Kelola Menu: key "setup", role "admin".
 *
 * Isinya sama persis kayak setupSpreadsheet() di editor: bikin sheet yang belum ada, nulis ulang header
 * sesuai config/config.js, nambah menu & setting default.
 */

const KEY_SETUP = 'setup';
const PESAN_BUKAN_ADMIN_SETUP = 'Cuma admin yang boleh jalanin setup.';

const SetupController = {
  cek(token) {
    AuthService.wajibAdmin(token, KEY_SETUP, PESAN_BUKAN_ADMIN_SETUP);
    return SetupService.cek();
  },

  jalankan(token) {
    AuthService.wajibAdmin(token, KEY_SETUP, PESAN_BUKAN_ADMIN_SETUP);
    const hasil = SetupService.jalankan();
    hasil.ringkas = SetupService.teksHasil(hasil);
    return hasil;
  },
};

/* Dijalankan dari editor Apps Script (pilih di dropdown Run) */

/**
 * Siapin semua sheet. Cara pakai: edit config/config.js → clasp push → jalanin ini dari editor.
 * Bisa juga dari web lewat halaman Setup (khusus admin).
 */
function setupSpreadsheet() {
  AuthService.hanyaPemilik();
  const hasil = SetupService.jalankan();
  SetupService.teksHasil(hasil).forEach((baris) => console.log(baris));
  console.log('Spreadsheet siap: ' + hasil.url);
}
