/**
 * Menu.js — menu navigasi diambil dari sheet "menu".
 *
 * Kolom: key | label | icon | role | urutan | aktif | parent
 *   key     = nama folder halaman di src/pages/ (mis. "dashboard" → src/pages/dashboard/)
 *   role    = siapa yang boleh lihat. Kosong = semua role. Beberapa role: "admin,user"
 *   urutan  = urutan di antara menu yang se-level
 *   aktif   = centang buat nampilin
 *   parent  = kosong → menu utama. Diisi key menu lain → jadi sub menu (child) dari menu itu.
 *
 * Menu yang punya sub menu = grup. Grup nggak butuh folder halaman: diklik → buka sub menu pertama.
 * Cuma 1 tingkat. Kalau parent-nya nggak ketemu, atau parent-nya sendiri sub menu,
 * menu itu dianggap menu utama (biar halaman nggak ilang gara-gara salah ketik).
 * Grup nonaktif / role-nya nggak boleh → semua sub menu-nya ikut ilang.
 *
 * Ubah sheet menu → langsung kepakai pas user login berikutnya, tanpa clasp push.
 * Tapi halaman baru tetap butuh folder + kodenya (itu yang perlu di-push).
 */

/**
 * Dipanggil dari halaman setelah login. Balikin menu yang boleh dilihat role user ini,
 * datar dan udah urut: tiap grup langsung diikutin sub menu-nya.
 *   [{ key, label, icon, parent: '' | key grup, grup: true/false }]
 */
function ambilMenu(token) {
  const user = wajibLogin_(token);
  return menuUntukRole_(user.role);
}

/**
 * Pasang di fungsi data halaman tertentu biar nggak bisa diakses role lain, contoh:
 *
 *   function ambilDaftarUser(token) {
 *     const user = wajibAkses_(token, 'users');
 *     ...
 *   }
 */
function wajibAkses_(token, halaman) {
  const user = wajibLogin_(token);
  if (!menuUntukRole_(user.role).some((m) => m.key === halaman && !m.grup)) {
    throw new Error('Lu nggak punya akses ke halaman ini.');
  }
  return user;
}

function menuUntukRole_(role) {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MENU.name);
  if (!sh || sh.getLastRow() < 2) return [];
  return susunMenu_(sh.getDataRange().getValues(), role);
}

/**
 * Susun menu dari isi sheet menu (baris pertama = header) buat satu role.
 * Dipisah dari menuUntukRole_ biar Kelola Menu bisa "nyoba" perubahan dulu sebelum disimpan.
 */
function susunMenu_(data, role) {
  if (!data || data.length < 2) return [];
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const ambil = (baris, nama) => (h.indexOf(nama) >= 0 ? baris[h.indexOf(nama)] : '');

  // Key dobel: yang paling atas yang dipakai.
  const perKey = {};
  const semua = [];
  data.slice(1).forEach((r) => {
    const key = String(ambil(r, 'key')).trim();
    if (!key || perKey[key]) return;
    const m = {
      key: key,
      label: String(ambil(r, 'label') || key).trim(),
      icon: String(ambil(r, 'icon') || '').trim(),
      role: String(ambil(r, 'role') || ''),
      urutan: Number(ambil(r, 'urutan')) || 999,
      aktif: isAktif_(ambil(r, 'aktif')),
      parent: String(ambil(r, 'parent') || '').trim(),
    };
    perKey[key] = m;
    semua.push(m);
  });

  // Tentuin level. Parent dianggap sah kalau ada dan dia sendiri menu utama.
  const utama = (m) => !m.parent || m.parent === m.key || !perKey[m.parent];
  semua.forEach((m) => {
    m.induk = !utama(m) && utama(perKey[m.parent]) ? m.parent : '';
  });

  const urut = (a, b) => a.urutan - b.urutan; // sort stabil: urutan sama → ikut urutan baris di sheet
  const hasil = [];
  semua
    .filter((m) => !m.induk && m.aktif && bolehRole_(m.role, role))
    .sort(urut)
    .forEach((m) => {
      const barisAnak = semua.filter((a) => a.induk === m.key);
      const anak = barisAnak.filter((a) => a.aktif && bolehRole_(a.role, role)).sort(urut);
      if (barisAnak.length && !anak.length) return; // grup tanpa sub menu yang boleh dilihat → disembunyiin

      hasil.push({ key: m.key, label: m.label, icon: m.icon, parent: '', grup: anak.length > 0 });
      anak.forEach((a) => {
        hasil.push({ key: a.key, label: a.label, icon: a.icon, parent: m.key, grup: false });
      });
    });
  return hasil;
}

function bolehRole_(daftar, role) {
  const list = String(daftar)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.length === 0 || list.includes(String(role).trim().toLowerCase());
}
