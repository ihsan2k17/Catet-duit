/**
 * auth.repository.js — data login yang bukan di sheet: sesi & hitungan salah password (CacheService),
 * pepper password (Script Properties).
 *
 * PENTING: jangan hapus Script Property "PASSWORD_PEPPER" (Project Settings → Script Properties).
 * Kalau kehapus, semua password yang udah di-hash nggak bisa dipakai login lagi.
 */
const AuthRepository = {
  jumlahGagal(email) {
    return Number(CacheService.getScriptCache().get('gagal_' + email) || 0);
  },

  catatGagal(email, jumlah, detik) {
    CacheService.getScriptCache().put('gagal_' + email, String(jumlah), detik);
  },

  hapusGagal(email) {
    CacheService.getScriptCache().remove('gagal_' + email);
  },

  simpanSesi(token, sesi, detik) {
    CacheService.getScriptCache().put('sesi_' + token, JSON.stringify(sesi), detik);
  },

  /** Isi sesi, atau null kalau token udah habis / ngaco. */
  ambilSesi(token) {
    const data = CacheService.getScriptCache().get('sesi_' + token);
    return data ? JSON.parse(data) : null;
  },

  hapusSesi(token) {
    CacheService.getScriptCache().remove('sesi_' + token);
  },

  pepper() {
    const props = PropertiesService.getScriptProperties();
    let p = props.getProperty('PASSWORD_PEPPER');
    if (!p) {
      p = Utilities.getUuid() + Utilities.getUuid();
      props.setProperty('PASSWORD_PEPPER', p);
    }
    return p;
  },
};
