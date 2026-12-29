/**
 * datamaster.repository.js — sheet master: Master Jenis Saham, Master Jenis Reksadana, Master Product Reksadana,
 * Master Jenis Transaksi. Dipakai halaman Data Master, Saham, Reksadana.
 */
const DataMasterRepository = {
  /** Baca sheet master / transaksi + cek kolomnya lengkap sesuai headers di config. */
  tabel(def) {
    return SheetRepository.tabel(def.name, def.headers, def.name, 'Jalankan setup dulu (halaman Setup).');
  },

  /** Master Jenis Transaksi (dipakai halaman Saham & Reksadana). */
  tabelJenisTransaksi() {
    return SheetRepository.tabel(CONFIG.SHEETS.MASTERJENISTRANSAKSI.name, ['jenis id', 'jenis', 'keterangan', 'arah'], 'MasterJenisTransaksi');
  },

  /** Master Jenis Saham (kode saham). */
  tabelJenisSaham() {
    return SheetRepository.tabel(CONFIG.SHEETS.MASTERJENISSAHAMTRANSAKSI.name, ['jenis saham id', 'jenis saham', 'keterangan'], 'Master Jenis Saham');
  },

  /** Isi Master Jenis Reksadana: [{ jenisReksadana, keterangan }]. Sheet / kolom belum ada → throw. */
  daftarJenisReksadana() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.MASTERJENISREKSADANATRANSAKSI.name);
    if (!sh) throw new Error('sheet-nya belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    const kol = (k) => h.indexOf(k);
    if (kol('jenis reksadana') < 0) throw new Error('kolom "jenis reksadana" belum ada.');
    const hasil = [];
    rows.slice(1).forEach((r) => {
      const jenis = String(r[kol('jenis reksadana')]).trim();
      if (jenis) hasil.push({ jenisReksadana: jenis, keterangan: kol('keterangan') >= 0 ? String(r[kol('keterangan')]).trim() : '' });
    });
    return hasil;
  },

  /** Isi Master Product Reksadana: [{ id, jenisReksadana, produkReksadana, keterangan }]. Sheet / kolom belum ada → throw. */
  daftarProduk() {
    const sh = SheetRepository.sheet(CONFIG.SHEETS.MASTERPRODUCTREKSADANATRANSAKSI.name);
    if (!sh) throw new Error('sheet-nya belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    const kol = (k) => h.indexOf(k);
    ['jenis reksadana', 'produk reksadana'].forEach((k) => {
      if (kol(k) < 0) throw new Error('kolom "' + k + '" belum ada.');
    });
    const hasil = [];
    rows.slice(1).forEach((r) => {
      const produk = String(r[kol('produk reksadana')]).trim();
      if (!produk) return;
      hasil.push({
        id: kol('id') >= 0 ? String(r[kol('id')]).trim() : '',
        jenisReksadana: String(r[kol('jenis reksadana')]).trim(),
        produkReksadana: produk,
        keterangan: kol('keterangan') >= 0 ? String(r[kol('keterangan')]).trim() : ''
      });
    });
    return hasil;
  },

  /** Berapa kali tiap nama dipakai, per tempat di m.dipakai: [{ nama: jumlah }, ...]. Sheet belum ada → kosong. */
  hitungPemakaian(m) {
    return m.dipakai.map((d) => {
      const jumlah = {};
      const sh = SheetRepository.sheet(d.def().name);
      if (!sh || sh.getLastRow() < 2) return jumlah;
      const rows = sh.getDataRange().getValues();
      const k = rows[0].map((x) => String(x).trim().toLowerCase()).indexOf(d.kolom);
      if (k < 0) return jumlah;
      for (let r = 1; r < rows.length; r++) {
        const n = String(rows[r][k]).trim();
        if (n) jumlah[n] = (jumlah[n] || 0) + 1;
      }
      return jumlah;
    });
  },

  /** Ganti semua nilai `lama` jadi `baru` di 1 kolom sheet (1x tulis). Balikin jumlah baris yang diganti. */
  gantiNilaiKolom(def, kolom, lama, baru) {
    const sh = SheetRepository.sheet(def.name);
    if (!sh || sh.getLastRow() < 2) return 0;
    const rows = sh.getDataRange().getValues();
    const k = rows[0].map((x) => String(x).trim().toLowerCase()).indexOf(kolom);
    if (k < 0) return 0;
    let diganti = 0;
    const isi = [];
    for (let r = 1; r < rows.length; r++) {
      let v = rows[r][k];
      if (String(v).trim() === lama) {
        v = baru;
        diganti++;
      }
      isi.push([v]);
    }
    if (diganti) sh.getRange(2, k + 1, isi.length, 1).setValues(isi);
    return diganti;
  },

  /** Produk ganti jenis → kolom "jenis reksadana" di semua transaksi produk itu ikut. */
  gantiJenisProdukDiTransaksi(produk, jenisBaru) {
    const def = CONFIG.SHEETS.REKSADANATRANSAKSI;
    const sh = SheetRepository.sheet(def.name);
    if (!sh || sh.getLastRow() < 2) return 0;
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    const kProduk = h.indexOf('produk reksadana');
    const kJenis = h.indexOf('jenis reksadana');
    if (kProduk < 0 || kJenis < 0) return 0;
    let diganti = 0;
    const isi = [];
    for (let r = 1; r < rows.length; r++) {
      let v = rows[r][kJenis];
      if (String(rows[r][kProduk]).trim() === produk && String(v).trim() !== jenisBaru) {
        v = jenisBaru;
        diganti++;
      }
      isi.push([v]);
    }
    if (diganti) sh.getRange(2, kJenis + 1, isi.length, 1).setValues(isi);
    return diganti;
  },

  /** Tambah 1 baris. t = hasil tabel(), isi: { 'nama kolom': nilai } */
  tambah(t, isi) {
    t.sh.appendRow(Util.barisDariIsi(t.h, isi));
  },

  /** Tulis 1 sel. nomorBaris = baris di sheet (1 = header), kolom = index kolom (0 = A). */
  ubahSel(t, nomorBaris, kolom, nilai) {
    t.sh.getRange(nomorBaris, kolom + 1).setValue(nilai);
  },

  hapusBaris(t, nomorBaris) {
    t.sh.deleteRow(nomorBaris);
  },
};
