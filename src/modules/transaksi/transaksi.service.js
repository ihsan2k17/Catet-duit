/**
 * transaksi.service.js — catat, ubah, hapus transaksi.
 *
 * Tiap transaksi otomatis dikasih Email pemilik (user yang login), ID, dan waktu Dibuat.
 * User cuma bisa ngubah/hapus transaksinya sendiri. Admin bisa semua.
 * Transaksi:Bersama (sheet settings) = TRUE → semua user lihat semua transaksi (dompet bareng).
 */

const BATAS_DAFTAR = 150;

const TransaksiService = {
  /** Semua transaksi yang boleh dilihat user ini (punya sendiri, atau semua kalau Transaksi:Bersama). */
  milikUser(user) {
    const semua = TransaksiRepository.semua();
    if (!semua.length) return semua;
    const bersama = SettingsRepository.bool('Transaksi:Bersama');
    const email = String(user.email).trim().toLowerCase();
    return semua.filter((t) => bersama || t.pemilik === email);
  },

  /** Data buat ngisi form: kategori per tipe, akun yang pernah dipakai, tanggal hari ini. */
  infoForm(user) {
    const akun = {};
    TransaksiService.milikUser(user).forEach((t) => {
      if (t.akun) akun[t.akun] = (akun[t.akun] || 0) + 1;
    });
    return {
      hariIni: Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      kategori: KategoriRepository.daftar(),
      akun: Object.keys(akun)
        .sort((a, b) => akun[b] - akun[a])
        .slice(0, 20),
    };
  },

  /** BATAS_DAFTAR transaksi terakhir (tanggal terbaru di atas). */
  terbaru(user) {
    return TransaksiService.milikUser(user)
      .sort((a, b) => (a.tanggal !== b.tanggal ? (a.tanggal < b.tanggal ? 1 : -1) : b.urut - a.urut || b.baris - a.baris))
      .slice(0, BATAS_DAFTAR)
      .map((t) => ({
        id: t.id,
        tanggal: t.tanggal,
        keterangan: t.keterangan,
        kategori: t.kategori,
        tipe: t.tipe,
        jumlah: t.jumlah,
        akun: t.akun,
        catatan: t.catatan,
        bolehUbah: !!t.id && TransaksiService.bolehUbah(user, t.pemilik),
      }));
  },

  /**
   * Simpan transaksi. Kalau data.id ada → ubah transaksi itu, kalau nggak → transaksi baru.
   * data: { id?, tanggal: 'yyyy-MM-dd', tipe, kategori, jumlah, keterangan?, akun?, catatan? }
   */
  simpan(user, data) {
    data = data || {};
    const v = TransaksiService.validasi(data);
    if (v.error) return { ok: false, pesan: v.error };

    return Util.denganKunci(10000, () => {
      const t = TransaksiRepository.tabel();
      const rows = t.rows;
      const kol = (nama) => t.h.indexOf(nama);
      const isi = {
        tanggal: v.tanggal,
        keterangan: v.keterangan,
        kategori: v.kategori,
        tipe: v.tipe,
        jumlah: v.jumlah,
        akun: v.akun,
        catatan: v.catatan,
      };

      if (data.id) {
        const r = TransaksiService.cariBarisId(rows, kol('id'), data.id);
        if (r < 0) return { ok: false, pesan: 'Transaksi nggak ketemu, mungkin udah dihapus.' };
        if (!TransaksiService.bolehUbah(user, String(rows[r][kol('email')]).trim().toLowerCase())) {
          return { ok: false, pesan: 'Lu nggak boleh ngubah transaksi ini.' };
        }
        // Cuma kolom isian yang ditulis ulang. Email, ID, Dibuat nggak disentuh.
        TransaksiRepository.ubahKolom(t, r + 1, isi);
        TransaksiService.catatHasilBaca(user, data.bacaId, v);
        return { ok: true, pesan: 'Perubahan tersimpan.' };
      }

      isi.email = Util.teksAman(user.email, 200);
      isi.id = Util.idBaru();
      isi.dibuat = new Date();
      TransaksiRepository.tambah(t, isi);
      TransaksiService.catatHasilBaca(user, data.bacaId, v);
      return { ok: true, pesan: 'Transaksi tersimpan.' };
    });
  },

  hapus(user, id) {
    return Util.denganKunci(10000, () => {
      const t = TransaksiRepository.tabel();
      const r = TransaksiService.cariBarisId(t.rows, t.h.indexOf('id'), id);
      if (r < 0) return { ok: false, pesan: 'Transaksi nggak ketemu, mungkin udah dihapus.' };
      if (!TransaksiService.bolehUbah(user, String(t.rows[r][t.h.indexOf('email')]).trim().toLowerCase())) {
        return { ok: false, pesan: 'Lu nggak boleh ngehapus transaksi ini.' };
      }
      TransaksiRepository.hapusBaris(t, r + 1);
      return { ok: true, pesan: 'Transaksi dihapus.' };
    });
  },

  /** Kalau transaksi ini diisi dari baca struk (ada bacaId), catat tebakan vs yang disimpen ke Log Baca (BelajarStrukService). */
  catatHasilBaca(user, bacaId, v) {
    if (!bacaId) return;
    BelajarStrukService.catatHasilBaca(user, bacaId, {
      jumlah: v.jumlah,
      tanggal: Utilities.formatDate(v.tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      kategori: v.kategori,
      tipe: v.tipe,
      keterangan: v.keterangan,
    });
  },

  validasi(d) {
    const teksTgl = String(d.tanggal || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(teksTgl)) return { error: 'Tanggal nggak valid.' };
    const tahun = Number(teksTgl.slice(0, 4));
    const tanggal = Utilities.parseDate(teksTgl + ' 12:00', CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
    if (tahun < 2000 || tahun > 2100 || Utilities.formatDate(tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd') !== teksTgl) {
      return { error: 'Tanggal nggak valid.' };
    }

    const tipe = String(d.tipe || '');
    if (!CONFIG.TIPE.includes(tipe)) return { error: 'Tipe harus Pengeluaran atau Pemasukan.' };

    const kategori = String(d.kategori || '').trim();
    if (!(KategoriRepository.daftar()[tipe] || []).includes(kategori)) {
      return { error: 'Kategori "' + kategori + '" nggak ada di daftar ' + tipe.toLowerCase() + '.' };
    }

    const jumlah = Number(d.jumlah);
    if (!Number.isFinite(jumlah) || jumlah <= 0) return { error: 'Jumlah harus lebih dari 0.' };
    if (jumlah > 1e12) return { error: 'Jumlahnya kegedean.' };

    return {
      tanggal: tanggal,
      tipe: tipe,
      kategori: kategori,
      jumlah: Math.round(jumlah),
      keterangan: Util.teksAman(d.keterangan, 200),
      akun: Util.teksAman(d.akun, 50),
      catatan: Util.teksAman(d.catatan, 500),
    };
  },

  cariBarisId(rows, kolId, id) {
    id = String(id || '').trim();
    if (!id) return -1;
    for (let r = 1; r < rows.length; r++) {
      if (String(rows[r][kolId]).trim() === id) return r;
    }
    return -1;
  },

  bolehUbah(user, pemilik) {
    return user.role === 'admin' || pemilik === String(user.email).trim().toLowerCase();
  },
};
