/**
 * Api.js — pintu masuk buat frontend React (folder frontend/), lewat fetch ke URL /exec.
 *
 * Frontend ngirim POST dengan body JSON (Content-Type text/plain, biar nggak kena preflight CORS):
 *   { "aksi": "ambilDashboard", "args": ["<token>", "bulanan", "2026-12"] }
 * Balikannya selalu JSON:
 *   { "ok": true,  "data": <hasil fungsi> }
 *   { "ok": false, "error": "pesan error" }
 *
 * Cuma fungsi yang namanya ada di AKSI_API yang bisa dipanggil. Pengecekan login / akses tetap di
 * fungsinya masing-masing (wajibAkses_ dll), sama kayak waktu dipanggil lewat google.script.run.
 *
 * Fungsinya dicari pakai nama (teks) pas dipanggil, bukan ditulis langsung (login: login), soalnya
 * urutan file Apps Script nggak pasti: kalau Api.js kebaca duluan, fungsi di file lain belum ada.
 */
const AKSI_API = [
  // Tanpa login
  'configPublik', 'login', 'register', 'cekSesi', 'logout',
  'CalculationDataCostAveragingAllVariance', 'CalculationKreditKendaraanBermotor',
  'CalculationKprKonvensional', 'CalculationKprSyariah', 'CalculationKprSubsidi', 'CalculationKprInHouse',

  // Menu & dashboard
  'ambilMenu', 'ambilDashboard', 'AmbilDashboardSaham', 'ambilDashboardReksadana',

  // Transaksi + baca struk
  'ambilTransaksiTerbaru', 'infoFormTransaksi', 'simpanTransaksi', 'hapusTransaksi', 'bacaStruk',

  // Saham
  'getDataSahamTransaksi', 'getJenisTransaksi', 'getJenisSaham', 'saveDataSahamTransaksi',
  'uploadSahamTransaksi', 'bacaScreenshotSaham',

  // Reksadana
  'getPortfolioReksadana', 'simpanPortfolioReksadana', 'hapusPortfolioReksadana', 'getMasterReksadana',
  'getDataReksadanaTransaksi', 'saveDataReksadanaTransaksi', 'uploadReksadanaTransaksi', 'bacaScreenshotReksadana',

  // Data master, kelola menu & user, setup
  'getDataMaster', 'simpanDataMaster', 'hapusDataMaster',
  'DaftarMenu', 'TambahMenu', 'UbahMenu',
  'ManageUsers', 'ChangeUser', 'DaftarRole',
  'cekSetup', 'jalankanSetupWeb',
];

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
    if (AKSI_API.indexOf(aksi) < 0) throw new Error('Aksi nggak dikenal: ' + aksi);
    const fungsi = globalThis[aksi];
    if (typeof fungsi !== 'function') throw new Error('Fungsi ' + aksi + ' belum ada di server.');

    const args = Array.isArray(req.args) ? req.args : [];
    hasil = { ok: true, data: fungsi.apply(null, args) };
  } catch (err) {
    hasil = { ok: false, error: err && err.message ? err.message : String(err) };
  }

  // JSON.stringify ngubah Date jadi teks ISO, undefined jadi dibuang (sama kayak google.script.run → null)
  const json = JSON.stringify(hasil, function (kunci, nilai) {
    return nilai === undefined ? null : nilai;
  });
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/** Setting publik buat frontend (versi objek dari configPublik_ di Web.js). */
function configPublik() {
  return JSON.parse(configPublik_());
}
