/**
 * auth.service.js — login, daftar, sesi, cek akses halaman, hash password.
 *
 * Deploy sebagai web app: Execute as = Me, Who has access = Anyone. Spreadsheet NGGAK perlu dibagikan ke siapa pun:
 * semua baca/tulis lewat script ini, pakai izin akun lu.
 *
 * Lama sesi, batas salah password, lama dikunci & aturan daftar diatur di sheet "settings"
 * (lihat config/settings.config.js).
 */
const AuthService = {
  /**
   * Setting yang aman dikirim ke browser sebelum login (dipanggil frontend lewat aksi "configPublik" di core/api.router.js).
   * Jangan taruh yang rahasia di sini.
   */
  configPublik() {
    try {
      return {
        registerBuka: SettingsRepository.bool('Register:Buka'),
        minPassword: SettingsRepository.angka('Auth:MinPassword'),
      };
    } catch (e) {
      return { registerBuka: false, minPassword: 8 }; // spreadsheet belum siap: tutup register
    }
  },

  login(email, password) {
    email = String(email || '').trim().toLowerCase();
    password = String(password || '');
    if (!email || !password) return { ok: false, pesan: 'Email dan password wajib diisi.' };

    const maksGagal = SettingsRepository.angka('Auth:MaksGagal');
    const kunciMenit = SettingsRepository.angka('Auth:KunciMenit');

    const gagal = AuthRepository.jumlahGagal(email);
    if (gagal >= maksGagal) {
      return { ok: false, pesan: 'Kebanyakan salah. Coba lagi ' + kunciMenit + ' menit lagi.' };
    }

    const user = UserRepository.cari(email);
    if (!user || !AuthService.cocokPassword(password, user)) {
      AuthRepository.catatGagal(email, gagal + 1, Util.detikCache(kunciMenit));
      return { ok: false, pesan: 'Email atau password salah.' };
    }
    if (!user.aktif) return { ok: false, pesan: 'Akun lu belum aktif. Hubungi admin.' };

    AuthRepository.hapusGagal(email);
    const token = Utilities.getUuid();
    const sesi = { email: user.email, role: user.role };
    AuthRepository.simpanSesi(token, sesi, Util.detikCache(SettingsRepository.angka('Auth:SesiMenit')));
    return { ok: true, token: token, user: sesi };
  },

  register(email, password) {
    if (!SettingsRepository.bool('Register:Buka')) {
      return { ok: false, pesan: 'Pendaftaran lagi ditutup.' };
    }

    email = String(email || '').trim().toLowerCase();
    password = String(password || '');
    const minPassword = SettingsRepository.angka('Auth:MinPassword');

    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || email.length > 200) {
      return { ok: false, pesan: 'Format email nggak valid.' };
    }
    if (password.length < minPassword) {
      return { ok: false, pesan: 'Password minimal ' + minPassword + ' karakter.' };
    }
    if (password.length > 200) {
      return { ok: false, pesan: 'Password kepanjangan (maksimal 200 karakter).' };
    }

    let role = String(SettingsRepository.ambil('Register:RoleDefault')).trim();
    if (!CONFIG.ROLE.includes(role)) role = 'user';
    const aktif = SettingsRepository.bool('Register:LangsungAktif');

    // Kunci biar dua orang daftar pakai email sama di detik yang sama nggak dobel.
    const sudahAda = Util.denganKunci(10000, () => {
      if (UserRepository.cari(email)) return true;
      UserRepository.tambah({
        email: Util.teksAman(email, 200),
        password: AuthService.hashPassword(password),
        role: role,
        aktif: aktif,
      });
      return false;
    });
    if (sudahAda) return { ok: false, pesan: 'Email ini udah terdaftar.' };

    return {
      ok: true,
      aktif: aktif,
      pesan: aktif
        ? 'Akun berhasil dibuat. Silakan masuk.'
        : 'Akun berhasil dibuat. Tunggu admin ngaktifin dulu ya.',
    };
  },

  /** Data user kalau token masih berlaku, null kalau udah habis. */
  cekSesi(token) {
    if (!token) return null;
    return AuthRepository.ambilSesi(token);
  },

  logout(token) {
    if (token) AuthRepository.hapusSesi(token);
  },

  /**
   * Pasang di awal tiap controller yang butuh login: const user = AuthService.wajibLogin(token);
   * Sekalian ngecek ulang isactive, jadi user yang dinonaktifin langsung ketendang.
   */
  wajibLogin(token) {
    const sesi = AuthService.cekSesi(token);
    if (!sesi) throw new Error('Sesi habis, silakan login lagi.');
    const user = UserRepository.cari(sesi.email);
    if (!user || !user.aktif) {
      AuthService.logout(token);
      throw new Error('Akun lu sudah nonaktif.');
    }
    return sesi;
  },

  /**
   * Login + halaman ini ada di menu role-nya (sheet menu). Pakai di controller halaman tertentu:
   *   const user = AuthService.wajibAkses(token, 'transaksi');
   */
  wajibAkses(token, halaman) {
    const user = AuthService.wajibLogin(token);
    if (!MenuService.menuUntukRole(user.role).some((m) => m.key === halaman && !m.grup)) {
      throw new Error('Lu nggak punya akses ke halaman ini.');
    }
    return user;
  },

  /** wajibAkses + harus role admin. pesan = error kalau bukan admin. */
  wajibAdmin(token, halaman, pesan) {
    const user = AuthService.wajibAkses(token, halaman);
    if (user.role !== 'admin') throw new Error(pesan);
    return user;
  },

  /**
   * Fungsi yang dijalanin dari editor (setupSpreadsheet, hashPasswordBaru, laporan, data contoh) dijaga pakai ini:
   * cuma jalan kalau yang ngejalanin itu pemilik script.
   */
  hanyaPemilik() {
    const aktif = Session.getActiveUser().getEmail();
    if (!aktif || aktif !== Session.getEffectiveUser().getEmail()) {
      throw new Error('Fungsi ini cuma boleh dijalankan pemilik script dari editor.');
    }
  },

  cocokPassword(password, user) {
    const tersimpan = user.password;
    if (!tersimpan) return false;
    if (tersimpan.startsWith('h1$')) {
      const salt = tersimpan.split('$')[1];
      return AuthService.hashPassword(password, salt) === tersimpan;
    }
    // Masih teks biasa (lupa jalanin hashPasswordBaru): cocokin, terus langsung ganti jadi hash.
    if (tersimpan !== password) return false;
    UserRepository.simpanPassword(user, AuthService.hashPassword(password));
    return true;
  },

  /** Format: h1$<salt>$<hmac-sha256 hex>. Kuncinya (pepper) disimpan di Script Properties. */
  hashPassword(password, salt) {
    salt = salt || Utilities.getUuid().replace(/-/g, '');
    const sig = Utilities.computeHmacSha256Signature(salt + password, AuthRepository.pepper());
    return 'h1$' + salt + '$' + Util.hex(sig);
  },

  /** Ganti semua password teks biasa di sheet users jadi hash. Balikin jumlah yang diganti. */
  hashSemuaPasswordBaru() {
    const t = UserRepository.tabel();
    let jumlah = 0;
    for (let r = 1; r < t.data.length; r++) {
      const pw = String(t.data[r][t.kol.password] || '');
      if (pw && !pw.startsWith('h1$')) {
        UserRepository.tulisPassword(t, r + 1, AuthService.hashPassword(pw));
        jumlah++;
      }
    }
    return jumlah;
  },
};
