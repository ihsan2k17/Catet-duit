/**
 * api.router.js — satu-satunya pintu masuk data: frontend React (folder frontend/) manggil lewat fetch ke URL /exec.
 *
 * Frontend ngirim POST dengan body JSON (Content-Type text/plain, biar nggak kena preflight CORS):
 *   { "aksi": "ambilDashboard", "args": ["<token>", "bulanan", "2026-12"] }
 * Balikannya selalu JSON:
 *   { "ok": true,  "data": <hasil controller> }
 *   { "ok": false, "error": "pesan error" }
 *
 * Alurnya: router (file ini) → controller (cek login / akses) → service (aturan & hitungan) → repository (sheet).
 * Cuma aksi yang ada di RUTE_API yang bisa dipanggil. Nama aksi sengaja nggak diubah dari versi lama,
 * biar frontend nggak perlu ikut diubah.
 *
 * Controller dipanggil lewat fungsi kecil (() => XController.y(...)), bukan ditulis langsung, soalnya urutan file
 * Apps Script nggak pasti: kalau file ini kebaca duluan, objek controller di file lain belum ada.
 */
const RUTE_API = {
  // Tanpa login
  configPublik: (...a) => AuthController.configPublik(...a),
  login: (...a) => AuthController.login(...a),
  register: (...a) => AuthController.register(...a),
  cekSesi: (...a) => AuthController.cekSesi(...a),
  logout: (...a) => AuthController.logout(...a),
  CalculationDataCostAveragingAllVariance: (...a) => AnalisaController.dca(...a),
  CalculationKreditKendaraanBermotor: (...a) => AnalisaController.kreditKendaraan(...a),
  CalculationKprKonvensional: (...a) => AnalisaController.kprKonvensional(...a),
  CalculationKprSyariah: (...a) => AnalisaController.kprSyariah(...a),
  CalculationKprSubsidi: (...a) => AnalisaController.kprSubsidi(...a),
  CalculationKprInHouse: (...a) => AnalisaController.kprInHouse(...a),

  // Menu & dashboard
  ambilMenu: (...a) => MenuController.ambil(...a),
  ambilDashboard: (...a) => DashboardController.transaksi(...a),
  AmbilDashboardSaham: (...a) => DashboardController.saham(...a),
  ambilDashboardReksadana: (...a) => DashboardController.reksadana(...a),

  // Transaksi + baca struk
  ambilTransaksiTerbaru: (...a) => TransaksiController.terbaru(...a),
  infoFormTransaksi: (...a) => TransaksiController.infoForm(...a),
  simpanTransaksi: (...a) => TransaksiController.simpan(...a),
  hapusTransaksi: (...a) => TransaksiController.hapus(...a),
  bacaStruk: (...a) => TransaksiController.bacaStruk(...a),

  // Saham
  getDataSahamTransaksi: (...a) => SahamController.riwayat(...a),
  getJenisTransaksi: (...a) => SahamController.jenisTransaksi(...a),
  getJenisSaham: (...a) => SahamController.kodeSaham(...a),
  saveDataSahamTransaksi: (...a) => SahamController.simpan(...a),
  uploadSahamTransaksi: (...a) => SahamController.upload(...a),
  bacaScreenshotSaham: (...a) => SahamController.bacaScreenshot(...a),

  // Reksadana
  getPortfolioReksadana: (...a) => ReksadanaController.daftarPortfolio(...a),
  simpanPortfolioReksadana: (...a) => ReksadanaController.simpanPortfolio(...a),
  hapusPortfolioReksadana: (...a) => ReksadanaController.hapusPortfolio(...a),
  getMasterReksadana: (...a) => ReksadanaController.master(...a),
  getDataReksadanaTransaksi: (...a) => ReksadanaController.isiPortfolio(...a),
  saveDataReksadanaTransaksi: (...a) => ReksadanaController.simpan(...a),
  uploadReksadanaTransaksi: (...a) => ReksadanaController.upload(...a),
  bacaScreenshotReksadana: (...a) => ReksadanaController.bacaScreenshot(...a),

  // Data master, kelola menu & user, setup (admin)
  getDataMaster: (...a) => DataMasterController.semua(...a),
  simpanDataMaster: (...a) => DataMasterController.simpan(...a),
  hapusDataMaster: (...a) => DataMasterController.hapus(...a),
  DaftarMenu: (...a) => MenuController.daftar(...a),
  TambahMenu: (...a) => MenuController.tambah(...a),
  UbahMenu: (...a) => MenuController.ubah(...a),
  ManageUsers: (...a) => UserController.daftar(...a),
  ChangeUser: (...a) => UserController.ubah(...a),
  DaftarRole: (...a) => UserController.daftarRole(...a),
  cekSetup: (...a) => SetupController.cek(...a),
  jalankanSetupWeb: (...a) => SetupController.jalankan(...a),
};

const API_MAKS_BODY = 25 * 1024 * 1024; // 25 MB (upload screenshot / Excel dalam base64)

function doPost(e) {
  let hasil;
  try {
    const teks = e && e.postData ? e.postData.contents : '';
    if (!teks) throw new Error('Body kosong.');
    if (teks.length > API_MAKS_BODY) throw new Error('Data yang dikirim kegedean.');

    let req;
    try {
      req = JSON.parse(teks);
    } catch (err) {
      throw new Error('Body bukan JSON.');
    }

    const aksi = String(req.aksi || '');
    // hasOwnProperty: biar nama bawaan objek (toString, constructor, __proto__) nggak bisa dipanggil
    if (!Object.prototype.hasOwnProperty.call(RUTE_API, aksi)) throw new Error('Aksi nggak dikenal: ' + aksi);

    const args = Array.isArray(req.args) ? req.args : [];
    hasil = { ok: true, data: RUTE_API[aksi](...args) };
  } catch (err) {
    hasil = { ok: false, error: err && err.message ? err.message : String(err) };
  }

  // JSON.stringify ngubah Date jadi teks ISO, undefined jadi null
  const json = JSON.stringify(hasil, function (kunci, nilai) {
    return nilai === undefined ? null : nilai;
  });
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
