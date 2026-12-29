/**
 * SetupWeb.js — halaman Setup: jalanin setupSpreadsheet dari web, tanpa buka editor Apps Script.
 * Khusus admin. Tambahin menunya lewat Kelola Menu: key "setup", role "admin".
 *
 * Isinya sama persis kayak setupSpreadsheet() di editor (lihat jalankanSetup_ di Setup.js):
 * bikin sheet yang belum ada, nulis ulang header sesuai CONFIG, nambah menu & setting default.
 */

const KEY_SETUP = 'setup';

/** Kondisi spreadsheet sekarang + apa yang bakal berubah kalau setup dijalanin (nggak nulis apa-apa). */
function cekSetup(token) {
    adminSetup_(token);
    const ss = getSpreadsheet_();
    const rencana = rencanaSetup_(ss);
    rencana.url = ss.getUrl();
    rencana.namaFile = ss.getName();
    return rencana;
}

/** Jalanin setup, sama kayak setupSpreadsheet() di editor. Balikin apa aja yang berubah. */
function jalankanSetupWeb(token) {
    adminSetup_(token);
    const hasil = jalankanSetup_();
    hasil.ringkas = teksHasilSetup_(hasil);
    return hasil;
}

function adminSetup_(token) {
    const user = wajibAkses_(token, KEY_SETUP);
    if (user.role !== 'admin') throw new Error('Cuma admin yang boleh jalanin setup.');
    return user;
}
