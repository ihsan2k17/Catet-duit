/**
 * contoh.service.js — data contoh buat nyobain dashboard (dijalanin dari editor, lihat contoh.controller.js).
 * Kolom Catatan transaksi contoh = "contoh", jadi gampang dihapus tanpa nyentuh transaksi asli.
 */

const PENANDA_CONTOH = 'contoh';

const ContohService = {
  /** Isi transaksi 120 hari terakhir buat tiap user aktif. Balikin { jumlah, emails }. */
  isi() {
    const headers = CONFIG.SHEETS.TRANSAKSI.headers;

    const { data, kol } = UserRepository.tabel();
    const emails = data
      .slice(1)
      .filter((r) => Util.isAktif(r[kol.aktif]))
      .map((r) => String(r[kol.email]).trim().toLowerCase())
      .filter(Boolean);
    if (!emails.length) throw new Error('Belum ada user aktif di sheet users.');

    const kategori = KategoriRepository.semuaBaris()
      .slice(1)
      .filter((r) => r[0]);
    const katKeluar = kategori.filter((r) => r[1] === 'Pengeluaran').map((r) => r[0]);
    const katMasuk = kategori.filter((r) => r[1] === 'Pemasukan').map((r) => r[0]);
    if (!katKeluar.length || !katMasuk.length) {
      throw new Error('Sheet Kategori butuh minimal 1 kategori Pengeluaran dan 1 Pemasukan.');
    }

    const akun = ['Cash', 'BCA', 'GoPay'];
    const acak = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const kini = new Date();
    const rows = [];

    emails.forEach((email) => {
      for (let i = 0; i < 120; i++) {
        const tgl = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - i, 12);
        const n = Math.floor(Math.random() * 4); // 0–3 pengeluaran per hari
        for (let k = 0; k < n; k++) {
          const kat = acak(katKeluar);
          const jumlah = Math.round((10000 + Math.random() * 190000) / 1000) * 1000;
          rows.push(ContohService.baris(headers, tgl, kat, 'Pengeluaran', jumlah, acak(akun), email));
        }
        if (tgl.getDate() === 25) {
          rows.push(ContohService.baris(headers, tgl, katMasuk[0], 'Pemasukan', 8000000, 'BCA', email));
        }
      }
    });

    TransaksiRepository.tambahBanyak(rows, headers.length);
    return { jumlah: rows.length, emails: emails };
  },

  /** Hapus semua transaksi yang Catatan-nya "contoh". Balikin jumlah yang dihapus. */
  hapus() {
    return TransaksiRepository.hapusYangCatatannya(PENANDA_CONTOH);
  },

  baris(headers, tgl, kategori, tipe, jumlah, akun, email) {
    const isi = {
      Tanggal: tgl,
      Keterangan: (tipe === 'Pemasukan' ? 'Contoh ' : 'Contoh belanja ') + kategori.toLowerCase(),
      Kategori: kategori,
      Tipe: tipe,
      Jumlah: jumlah,
      Akun: akun,
      Catatan: PENANDA_CONTOH,
      Email: Util.teksAman(email, 200),
      ID: Util.idBaru(),
      Dibuat: tgl,
    };
    return headers.map((h) => (h in isi ? isi[h] : ''));
  },
};
