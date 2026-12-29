/**
 * transaksi.repository.js — sheet "Transaksi"
 * (Tanggal | Keterangan | Kategori | Tipe | Jumlah | Akun | Catatan | Email | ID | Dibuat).
 */
const TransaksiRepository = {
  /**
   * Semua transaksi yang valid (Tanggal berisi tanggal, Jumlah > 0), tanggalnya udah jadi teks 'yyyy-MM-dd'.
   * pemilik = isi kolom Email (huruf kecil). Nyaring per user ada di TransaksiService.milikUser.
   */
  semua() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.TRANSAKSI.name);
    if (!sh || sh.getLastRow() < 2) return [];

    const data = sh.getDataRange().getValues();
    const h = data[0].map((x) => String(x).trim().toLowerCase());
    const ambil = Util.pembacaKolom(h);

    const hasil = [];
    for (let r = 1; r < data.length; r++) {
      const b = data[r];
      const tgl = ambil(b, 'tanggal');
      const jumlah = Number(ambil(b, 'jumlah'));
      if (!Util.isTanggal(tgl) || !(jumlah > 0)) continue;

      const dibuat = ambil(b, 'dibuat');
      hasil.push({
        tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        keterangan: String(ambil(b, 'keterangan') || ''),
        kategori: String(ambil(b, 'kategori') || 'Lainnya'),
        tipe: String(ambil(b, 'tipe') || '').trim(),
        jumlah: jumlah,
        akun: String(ambil(b, 'akun') || ''),
        catatan: String(ambil(b, 'catatan') || ''),
        id: String(ambil(b, 'id') || '').trim(),
        pemilik: String(ambil(b, 'email') || '').trim().toLowerCase(),
        urut: Util.isTanggal(dibuat) ? dibuat.getTime() : 0,
        baris: r,
      });
    }
    return hasil;
  },

  /** { sh, h, rows } + cek semua kolom ada. Dipakai pas simpan / hapus. */
  tabel() {
    return SheetRepository.tabel(CONFIG.SHEETS.TRANSAKSI.name,
      ['tanggal', 'keterangan', 'kategori', 'tipe', 'jumlah', 'akun', 'catatan', 'email', 'id', 'dibuat'], 'Transaksi');
  },

  /** Tambah 1 baris. isi: { 'nama kolom (huruf kecil)': nilai }. t = hasil tabel(). */
  tambah(t, isi) {
    const baris = new Array(t.h.length).fill('');
    Object.keys(isi).forEach((k) => (baris[t.h.indexOf(k)] = isi[k]));
    t.sh.appendRow(baris);
  },

  /** Tulis ulang kolom-kolom di isi aja (kolom lain kayak Email, ID, Dibuat nggak disentuh). */
  ubahKolom(t, nomorBaris, isi) {
    Object.keys(isi).forEach((k) => t.sh.getRange(nomorBaris, t.h.indexOf(k) + 1).setValue(isi[k]));
  },

  hapusBaris(t, nomorBaris) {
    t.sh.deleteRow(nomorBaris);
  },

  /** Tambah banyak baris sekaligus (rows udah urut sesuai CONFIG.SHEETS.TRANSAKSI.headers). */
  tambahBanyak(rows, lebar) {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.TRANSAKSI.name);
    const mulai = sh.getLastRow() + 1;
    const kurang = mulai + rows.length - 1 - sh.getMaxRows();
    if (kurang > 0) sh.insertRowsAfter(sh.getMaxRows(), kurang);
    sh.getRange(mulai, 1, rows.length, lebar).setValues(rows);
  },

  /** Hapus semua baris yang kolom Catatan-nya = penanda. Balikin jumlah yang dihapus. */
  hapusYangCatatannya(penanda) {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.TRANSAKSI.name);
    const data = sh.getDataRange().getValues();
    const iCatatan = data[0].map((x) => String(x).trim().toLowerCase()).indexOf('catatan');

    // Hapus dari bawah ke atas, per blok baris yang nyambung (biar cepet).
    let jumlah = 0;
    let r = data.length - 1;
    while (r >= 1) {
      if (String(data[r][iCatatan]).trim().toLowerCase() !== penanda) {
        r--;
        continue;
      }
      let awal = r;
      while (awal - 1 >= 1 && String(data[awal - 1][iCatatan]).trim().toLowerCase() === penanda) {
        awal--;
      }
      sh.deleteRows(awal + 1, r - awal + 1);
      jumlah += r - awal + 1;
      r = awal - 1;
    }
    return jumlah;
  },
};
