function ManageUsers(token) {
    const user = wajibAkses_(token, 'manageUser');
    if(user.role !== 'admin') throw new Error('Hanya admin yang bisa mengelola user.');

    // Get Data User
    const {data, kol} = sheetUsers_();
    return data.slice(1).map((b) => ({
        email: String(b[kol.email] || '').trim(),
        role: String(b[kol.role] || '').trim(),
        isActive: isAktif_(b[kol.aktif]),
    })).filter(f => f.email);
}

function DaftarRole(token) {
  const user = wajibAkses_(token, 'manageUser');
  if (user.role !== 'admin') throw new Error('Hanya admin yang bisa mengelola user.');
  return CONFIG.ROLE;
}


function ChangeUser(token, email, perubahan) {
  const admin = wajibAkses_(token, 'manageUser');
  if (admin.role !== 'admin') throw new Error('Hanya admin yang bisa mengelola user.');

  email = String(email || '').trim().toLowerCase();
  perubahan = perubahan || {};
  if ('role' in perubahan && !CONFIG.ROLE.includes(perubahan.role)) {
    return { ok: false, pesan: 'Role nggak dikenal.' };
  }
  if (email === admin.email && (perubahan.isActive === false || ('role' in perubahan && perubahan.role !== 'admin'))) {
    return { ok: false, pesan: 'Lu nggak bisa nonaktifin atau nurunin role akun lu sendiri.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const user = cariUser_(email); // dari Auth.js
    if (!user) return { ok: false, pesan: 'User nggak ketemu.' };
    const { sh, kol } = sheetUsers_(); // dari Auth.js
    const baris = user.sel.getRow(); // user.sel = sel password si user, dipakai buat tahu barisnya
    if ('role' in perubahan) sh.getRange(baris, kol.role + 1).setValue(perubahan.role);
    if ('isActive' in perubahan) sh.getRange(baris, kol.aktif + 1).setValue(!!perubahan.isActive);
    return { ok: true, pesan: 'Tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}