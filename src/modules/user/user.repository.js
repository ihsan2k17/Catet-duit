/**
 * user.repository.js — sheet "users" (email | password | role | isactive). Dipakai modul auth & kelola user.
 */
const UserRepository = {
  /** { sh, data (semua isi, baris 0 = header), kol: { email, password, role, aktif } } */
  tabel() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.USERS.name);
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
  },

  /** User berdasarkan email (huruf kecil), atau null. sel = sel password-nya (buat tahu barisnya). */
  cari(email) {
    const { sh, data, kol } = UserRepository.tabel();
    for (let r = 1; r < data.length; r++) {
      const baris = data[r];
      if (String(baris[kol.email]).trim().toLowerCase() !== email) continue;
      return {
        email: email,
        role: String(baris[kol.role] || 'user'),
        aktif: Util.isAktif(baris[kol.aktif]),
        password: String(baris[kol.password] || ''),
        sel: sh.getRange(r + 1, kol.password + 1),
      };
    }
    return null;
  },

  /** Tambah 1 user. isi: { email, password (udah di-hash), role, aktif } */
  tambah(isi) {
    const { sh, data, kol } = UserRepository.tabel();
    const baris = new Array(data[0].length).fill('');
    baris[kol.email] = isi.email;
    baris[kol.password] = isi.password;
    baris[kol.role] = isi.role;
    baris[kol.aktif] = isi.aktif;
    sh.appendRow(baris);
  },

  /** Ganti password user hasil cari() (dipakai pas password masih teks biasa diganti hash). */
  simpanPassword(user, hash) {
    user.sel.setValue(hash);
  },

  /** Tulis password ke baris tertentu. t = hasil tabel(). */
  tulisPassword(t, nomorBaris, hash) {
    t.sh.getRange(nomorBaris, t.kol.password + 1).setValue(hash);
  },

  /** Ubah role / aktif user hasil cari(). isi: { role?, aktif? } — yang nggak ada nggak disentuh. */
  ubah(user, isi) {
    const { sh, kol } = UserRepository.tabel();
    const baris = user.sel.getRow(); // user.sel = sel password si user, dipakai buat tahu barisnya
    if ('role' in isi) sh.getRange(baris, kol.role + 1).setValue(isi.role);
    if ('aktif' in isi) sh.getRange(baris, kol.aktif + 1).setValue(isi.aktif);
  },
};
