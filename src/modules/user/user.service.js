/**
 * user.service.js — halaman Kelola User: daftar user, ganti role, aktif / nonaktif.
 */
const UserService = {
  daftar() {
    const { data, kol } = UserRepository.tabel();
    return data.slice(1).map((b) => ({
      email: String(b[kol.email] || '').trim(),
      role: String(b[kol.role] || '').trim(),
      isActive: Util.isAktif(b[kol.aktif]),
    })).filter((f) => f.email);
  },

  daftarRole() {
    return CONFIG.ROLE;
  },

  /** perubahan: { role?, isActive? }. Admin nggak bisa nonaktifin / nurunin role akunnya sendiri. */
  ubah(admin, email, perubahan) {
    email = String(email || '').trim().toLowerCase();
    perubahan = perubahan || {};
    if ('role' in perubahan && !CONFIG.ROLE.includes(perubahan.role)) {
      return { ok: false, pesan: 'Role nggak dikenal.' };
    }
    if (email === admin.email && (perubahan.isActive === false || ('role' in perubahan && perubahan.role !== 'admin'))) {
      return { ok: false, pesan: 'Lu nggak bisa nonaktifin atau nurunin role akun lu sendiri.' };
    }

    return Util.denganKunci(10000, () => {
      const user = UserRepository.cari(email);
      if (!user) return { ok: false, pesan: 'User nggak ketemu.' };
      const isi = {};
      if ('role' in perubahan) isi.role = perubahan.role;
      if ('isActive' in perubahan) isi.aktif = !!perubahan.isActive;
      UserRepository.ubah(user, isi);
      return { ok: true, pesan: 'Tersimpan.' };
    });
  },
};
