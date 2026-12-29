/**
 * web.controller.js — pintu masuk GET ke URL /exec.
 *
 * Tampilan udah pindah ke frontend React (folder frontend/, di-hosting di Vercel), jadi Apps Script cuma jadi API:
 * semua data lewat POST (core/api.router.js). GET cuma buat ngecek /exec-nya hidup (buka URL-nya di browser).
 */

function doGet() {
  const json = JSON.stringify({ ok: true, data: { aplikasi: 'Catet Duit API', pesan: 'API aktif. Data lewat POST.' } });
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
