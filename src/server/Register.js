/**
 * Register.js — daftar akun sendiri dari halaman web.
 *
 * Aturannya di sheet "settings" (bisa diubah tanpa clasp push):
 *   Register:Buka           TRUE/FALSE  boleh daftar sendiri atau nggak
 *   Register:LangsungAktif  TRUE/FALSE  akun baru langsung bisa login, atau nunggu admin
 *   Register:RoleDefault    user        role buat akun baru
 *   Auth:MinPassword        8           panjang minimal password
 */

function register(email, password) {
  if (!settingBool_('Register:Buka')) {
    return { ok: false, pesan: 'Pendaftaran lagi ditutup.' };
  }

  email = String(email || '').trim().toLowerCase();
  password = String(password || '');
  const minPassword = settingAngka_('Auth:MinPassword');

  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || email.length > 200) {
    return { ok: false, pesan: 'Format email nggak valid.' };
  }
  if (password.length < minPassword) {
    return { ok: false, pesan: 'Password minimal ' + minPassword + ' karakter.' };
  }
  if (password.length > 200) {
    return { ok: false, pesan: 'Password kepanjangan (maksimal 200 karakter).' };
  }

  let role = String(setting_('Register:RoleDefault')).trim();
  if (!CONFIG.ROLE.includes(role)) role = 'user';
  const aktif = settingBool_('Register:LangsungAktif');

  // Kunci biar dua orang daftar pakai email sama di detik yang sama nggak dobel.
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (cariUser_(email)) return { ok: false, pesan: 'Email ini udah terdaftar.' };

    const { sh, data, kol } = sheetUsers_();
    const baris = new Array(data[0].length).fill('');
    baris[kol.email] = teksAman_(email, 200);
    baris[kol.password] = hashPassword_(password);
    baris[kol.role] = role;
    baris[kol.aktif] = aktif;
    sh.appendRow(baris);
  } finally {
    lock.releaseLock();
  }

  return {
    ok: true,
    aktif: aktif,
    pesan: aktif
      ? 'Akun berhasil dibuat. Silakan masuk.'
      : 'Akun berhasil dibuat. Tunggu admin ngaktifin dulu ya.',
  };
}
