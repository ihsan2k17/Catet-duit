/**
 * Auth.js — login pakai sheet "users" (halaman web-nya diatur di Web.js).
 *
 * Deploy sebagai web app: Execute as = Me, Who has access = Anyone.
 * Spreadsheet NGGAK perlu dibagikan ke siapa pun: semua baca/tulis lewat script ini,
 * pakai izin akun lu.
 *
 * Nambah user:
 *   1. Isi baris baru di sheet users: email, password (teks biasa), role, centang isactive.
 *   2. Jalankan hashPasswordBaru() dari editor → password langsung diganti jadi hash.
 *
 * Lama sesi, batas salah password & lama dikunci diatur di sheet "settings" (lihat Settings.js).
 *
 * PENTING: jangan hapus Script Property "PASSWORD_PEPPER" (Project Settings → Script Properties).
 * Kalau kehapus, semua password yang udah di-hash nggak bisa dipakai login lagi.
 */

/* ------------------------------------------------------------------ */
/* Dipanggil dari halaman lewat google.script.run                      */
/* ------------------------------------------------------------------ */

function login(email, password) {
  email = String(email || '').trim().toLowerCase();
  password = String(password || '');
  if (!email || !password) return { ok: false, pesan: 'Email dan password wajib diisi.' };

  const maksGagal = settingAngka_('Auth:MaksGagal');
  const kunciMenit = settingAngka_('Auth:KunciMenit');

  const cache = CacheService.getScriptCache();
  const kunciGagal = 'gagal_' + email;
  const gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= maksGagal) {
    return { ok: false, pesan: 'Kebanyakan salah. Coba lagi ' + kunciMenit + ' menit lagi.' };
  }

  const user = cariUser_(email);
  if (!user || !cocokPassword_(password, user)) {
    cache.put(kunciGagal, String(gagal + 1), detikCache_(kunciMenit));
    return { ok: false, pesan: 'Email atau password salah.' };
  }
  if (!user.aktif) return { ok: false, pesan: 'Akun lu belum aktif. Hubungi admin.' };

  cache.remove(kunciGagal);
  const token = Utilities.getUuid();
  const sesi = { email: user.email, role: user.role };
  cache.put('sesi_' + token, JSON.stringify(sesi), detikCache_(settingAngka_('Auth:SesiMenit')));
  return { ok: true, token: token, user: sesi };
}

/** Balikin data user kalau token masih berlaku, null kalau sudah habis. */
function cekSesi(token) {
  if (!token) return null;
  const data = CacheService.getScriptCache().get('sesi_' + token);
  return data ? JSON.parse(data) : null;
}

function logout(token) {
  if (token) CacheService.getScriptCache().remove('sesi_' + token);
}

/**
 * Pasang ini di awal tiap fungsi data yang dipanggil dari halaman, contoh:
 *
 *   function ambilTransaksi(token) {
 *     const user = wajibLogin_(token);
 *     ...
 *   }
 *
 * Sekalian ngecek ulang isactive, jadi user yang dinonaktifin langsung ketendang.
 */
function wajibLogin_(token) {
  const sesi = cekSesi(token);
  if (!sesi) throw new Error('Sesi habis, silakan login lagi.');
  const user = cariUser_(sesi.email);
  if (!user || !user.aktif) {
    logout(token);
    throw new Error('Akun lu sudah nonaktif.');
  }
  return sesi;
}

/* ------------------------------------------------------------------ */
/* Dijalankan dari editor Apps Script                                  */
/* ------------------------------------------------------------------ */

/** Ganti semua password teks biasa di sheet users jadi hash. */
function hashPasswordBaru() {
  hanyaPemilik_();
  const { sh, data, kol } = sheetUsers_();
  let jumlah = 0;
  for (let r = 1; r < data.length; r++) {
    const pw = String(data[r][kol.password] || '');
    if (pw && !pw.startsWith('h1$')) {
      sh.getRange(r + 1, kol.password + 1).setValue(hashPassword_(pw));
      jumlah++;
    }
  }
  console.log(jumlah + ' password di-hash.');
}

/* ------------------------------------------------------------------ */
/* Internal (akhiran _ = nggak bisa dipanggil dari halaman)            */
/* ------------------------------------------------------------------ */

/** Buka spreadsheet tanpa pernah bikin baru (aman dipanggil dari web app). */
function bukaSpreadsheet_() {
  if (bukaSpreadsheet_.ss) return bukaSpreadsheet_.ss; // cukup dibuka sekali per request
  const id =
    CONFIG.SPREADSHEET_ID || PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Spreadsheet belum di-setup. Jalankan setupSpreadsheet() dulu dari editor.');
  bukaSpreadsheet_.ss = SpreadsheetApp.openById(id);
  return bukaSpreadsheet_.ss;
}

function sheetUsers_() {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.USERS.name);
  if (!sh) throw new Error('Sheet users belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
  const data = sh.getDataRange().getValues();
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const kol = {
    email: h.indexOf('email'),
    password: h.indexOf('password'),
    role: h.indexOf('role'),
    aktif: h.indexOf('isactive'),
  };
  return { sh, data, kol };
}

function cariUser_(email) {
  const { sh, data, kol } = sheetUsers_();
  for (let r = 1; r < data.length; r++) {
    const baris = data[r];
    if (String(baris[kol.email]).trim().toLowerCase() !== email) continue;
    return {
      email: email,
      role: String(baris[kol.role] || 'user'),
      aktif: isAktif_(baris[kol.aktif]),
      password: String(baris[kol.password] || ''),
      sel: sh.getRange(r + 1, kol.password + 1),
    };
  }
  return null;
}

function cocokPassword_(password, user) {
  const tersimpan = user.password;
  if (!tersimpan) return false;
  if (tersimpan.startsWith('h1$')) {
    const salt = tersimpan.split('$')[1];
    return hashPassword_(password, salt) === tersimpan;
  }
  // Masih teks biasa (lupa jalanin hashPasswordBaru): cocokin, terus langsung ganti jadi hash.
  if (tersimpan !== password) return false;
  user.sel.setValue(hashPassword_(password));
  return true;
}

/** Format: h1$<salt>$<hmac-sha256 hex>. Kuncinya (pepper) disimpan di Script Properties. */
function hashPassword_(password, salt) {
  salt = salt || Utilities.getUuid().replace(/-/g, '');
  const sig = Utilities.computeHmacSha256Signature(salt + password, pepper_());
  return 'h1$' + salt + '$' + hex_(sig);
}

function pepper_() {
  const props = PropertiesService.getScriptProperties();
  let p = props.getProperty('PASSWORD_PEPPER');
  if (!p) {
    p = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('PASSWORD_PEPPER', p);
  }
  return p;
}

function hex_(bytes) {
  return bytes.map((b) => ((b & 0xff) + 0x100).toString(16).slice(1)).join('');
}

function isAktif_(v) {
  return v === true || ['true', 'ya', 'yes', 'aktif', '1'].includes(String(v).trim().toLowerCase());
}

/**
 * Semua fungsi tanpa akhiran _ bisa dipanggil dari halaman web oleh siapa aja.
 * Fungsi khusus admin (setupSpreadsheet, hashPasswordBaru) dijaga pakai ini:
 * cuma jalan kalau yang ngejalanin itu pemilik script (dari editor).
 */
function hanyaPemilik_() {
  const aktif = Session.getActiveUser().getEmail();
  if (!aktif || aktif !== Session.getEffectiveUser().getEmail()) {
    throw new Error('Fungsi ini cuma boleh dijalankan pemilik script dari editor.');
  }
}

/**
 * Teks dari user sebelum ditulis ke sheet: dipotong, dan kalau diawali = + - @
 * dikasih ' di depan biar nggak dianggap rumus (cegah formula injection).
 */
function teksAman_(s, maks) {
  s = String(s === null || s === undefined ? '' : s).trim().slice(0, maks || 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
