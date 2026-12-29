/**
 * ManageMenu.js — kelola sheet "menu" dari halaman Kelola Menu. Khusus admin.
 *
 * Key halaman ini 'manageMenu' (harus sama kayak data-halaman di managemenu.html dan key di sheet menu).
 * Pengaman: perubahan yang bikin admin nggak bisa buka Kelola Menu lagi otomatis ditolak.
 */

const KEY_KELOLA_MENU = 'manageMenu';
const KOLOM_MENU = ['key', 'label', 'icon', 'role', 'urutan', 'aktif', 'parent'];
const POLA_KEY_MENU = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

/** Semua menu (termasuk yang nonaktif) + daftar role, buat halaman Kelola Menu. */
function DaftarMenu(token) {
  adminMenu_(token);
  const { data, kol } = sheetMenu_();
  const sudah = {};
  const menu = [];
  data.slice(1).forEach((r) => {
    const key = String(r[kol.key]).trim();
    if (!key || sudah[key]) return; // key dobel: yang paling atas yang dipakai (sama kayak Menu.js)
    sudah[key] = true;
    menu.push({
      key: key,
      label: String(r[kol.label] || '').trim(),
      icon: String(r[kol.icon] || '').trim(),
      role: pecahRole_(r[kol.role]),
      urutan: Number(r[kol.urutan]) || 0,
      aktif: isAktif_(r[kol.aktif]),
      parent: String(r[kol.parent] || '').trim(),
    });
  });
  return { menu: menu, roles: CONFIG.ROLE };
}

/** Tambah menu baru. data: { key, label, icon?, role?: [], urutan?, aktif?, parent? } */
function TambahMenu(token, data) {
  const admin = adminMenu_(token);
  data = data || {};
  const key = String(data.key || '').trim();
  if (!POLA_KEY_MENU.test(key)) {
    return { ok: false, pesan: 'Key cuma boleh huruf, angka, - dan _, diawali huruf, tanpa spasi (maks 40).' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { sh, data: rows, kol } = sheetMenu_();
    const mirip = rows.slice(1).find((r) => String(r[kol.key]).trim().toLowerCase() === key.toLowerCase());
    if (mirip) {
      const lama = String(mirip[kol.key]).trim();
      return { ok: false, pesan: lama === key ? 'Key "' + key + '" udah dipakai.' : 'Udah ada key "' + lama + '" (cuma beda huruf besar-kecil). Pakai key lain biar nggak ketuker.' };
    }

    const parent = String(data.parent || '').trim();
    const baris = new Array(rows[0].length).fill('');
    baris[kol.key] = key;
    baris[kol.urutan] = urutanBerikut_(rows, kol, parent);
    baris[kol.aktif] = true;
    const isi = Object.assign({}, data, { label: String(data.label || '').trim() || key, parent: parent });
    const hasil = terapkanMenu_(baris, kol, isi, rows, key);
    if (hasil.error) return { ok: false, pesan: hasil.error };

    const kunci = cekNggakKekunci_(rows.concat([baris]), admin.role);
    if (kunci) return { ok: false, pesan: kunci };

    sh.appendRow(baris);
    return { ok: true, pesan: 'Menu "' + String(baris[kol.label]).replace(/^'/, '') + '" ditambahin.' };
  } finally {
    lock.releaseLock();
  }
}

/** Ubah menu yang udah ada. Key nggak bisa diubah. perubahan: { label?, icon?, role?, urutan?, aktif?, parent? } */
function UbahMenu(token, key, perubahan) {
  const admin = adminMenu_(token);
  key = String(key || '').trim();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { sh, data: rows, kol } = sheetMenu_();
    const i = rows.findIndex((r, n) => n > 0 && String(r[kol.key]).trim() === key);
    if (i < 0) return { ok: false, pesan: 'Menu "' + key + '" nggak ketemu, mungkin udah dihapus.' };

    const baris = rows[i].slice();
    const hasil = terapkanMenu_(baris, kol, perubahan || {}, rows, key);
    if (hasil.error) return { ok: false, pesan: hasil.error };
    if (!hasil.ubah.length) return { ok: true, pesan: 'Nggak ada yang berubah.' };

    const simulasi = rows.slice();
    simulasi[i] = baris;
    const kunci = cekNggakKekunci_(simulasi, admin.role);
    if (kunci) return { ok: false, pesan: kunci };

    // Cuma sel yang berubah yang ditulis (sel lain biarin, biar teks yang diawali = nggak jadi rumus).
    hasil.ubah.forEach((k) => sh.getRange(i + 1, kol[k] + 1).setValue(baris[kol[k]]));
    return { ok: true, pesan: 'Menu "' + (String(baris[kol.label]).replace(/^'/, '') || key) + '" tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */

function adminMenu_(token) {
  const user = wajibAkses_(token, KEY_KELOLA_MENU);
  if (user.role !== 'admin') throw new Error('Hanya admin yang bisa mengelola menu.');
  return user;
}

function sheetMenu_() {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MENU.name);
  if (!sh) throw new Error('Sheet menu belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
  const data = sh.getDataRange().getValues();
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const kol = {};
  KOLOM_MENU.forEach((k) => {
    kol[k] = h.indexOf(k);
    if (kol[k] < 0) throw new Error('Kolom "' + k + '" belum ada di sheet menu. Jalankan setupSpreadsheet() dulu dari editor.');
  });
  return { sh, data, kol };
}

/** Validasi + tulis isian ke array baris (belum ke sheet). Balikin { error } atau { ubah: [nama kolom] }. */
function terapkanMenu_(baris, kol, d, rows, key) {
  const ubah = [];
  const set = (k, v) => {
    baris[kol[k]] = v;
    ubah.push(k);
  };

  if ('label' in d) {
    const label = String(d.label || '').trim();
    if (!label) return { error: 'Label wajib diisi.' };
    if (label.length > 60) return { error: 'Label kepanjangan (maks 60 huruf).' };
    set('label', teksAman_(label, 60));
  }

  if ('icon' in d) {
    const icon = String(d.icon || '').trim();
    if (icon.length > 16) return { error: 'Icon kepanjangan, isi 1 emoji aja.' };
    set('icon', teksAman_(icon, 16));
  }

  if ('role' in d) {
    const lama = pecahRole_(baris[kol.role]);
    const list = Array.isArray(d.role) ? d.role.map((r) => String(r).trim().toLowerCase()).filter(Boolean) : pecahRole_(d.role);
    const unik = list.filter((r, n) => list.indexOf(r) === n);
    // Role harus ada di CONFIG.ROLE. Role lama yang udah ada di baris ini boleh dipertahanin.
    const asing = unik.filter((r) => !CONFIG.ROLE.includes(r) && !lama.includes(r));
    if (asing.length) return { error: 'Role "' + asing.join(', ') + '" nggak dikenal. Daftar role ada di CONFIG.ROLE (Setup.js).' };
    set('role', unik.join(','));
  }

  if ('urutan' in d) {
    const n = Number(d.urutan);
    if (!Number.isInteger(n) || n < 0 || n > 999) return { error: 'Urutan harus angka bulat 0–999.' };
    set('urutan', n);
  }

  if ('aktif' in d) set('aktif', !!d.aktif);

  if ('parent' in d) {
    const parent = String(d.parent || '').trim();
    if (parent) {
      if (parent === key) return { error: 'Menu nggak bisa jadi sub menu dirinya sendiri.' };
      const p = rows.slice(1).find((r) => String(r[kol.key]).trim() === parent);
      if (!p) return { error: 'Menu induk "' + parent + '" nggak ada.' };
      if (String(p[kol.parent] || '').trim()) {
        return { error: '"' + parent + '" itu sub menu. Sub menu nggak bisa punya sub menu lagi (cuma 1 tingkat).' };
      }
      if (rows.slice(1).some((r) => String(r[kol.parent] || '').trim() === key)) {
        return { error: 'Menu ini punya sub menu, jadi harus tetap jadi menu utama (cuma 1 tingkat).' };
      }
    }
    set('parent', parent);
  }

  return { ubah: ubah };
}

/** Tolak perubahan yang bikin admin nggak bisa buka Kelola Menu lagi. */
function cekNggakKekunci_(rows, role) {
  const masih = susunMenu_(rows, role).some((m) => m.key === KEY_KELOLA_MENU && !m.grup);
  return masih ? '' : 'Dibatalin: perubahan ini bikin lu nggak bisa buka Kelola Menu lagi.';
}

function urutanBerikut_(rows, kol, parent) {
  let maks = 0;
  rows.slice(1).forEach((r) => {
    if (String(r[kol.parent] || '').trim() === parent) maks = Math.max(maks, Number(r[kol.urutan]) || 0);
  });
  return maks + 1;
}

function pecahRole_(v) {
  return String(v || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}
