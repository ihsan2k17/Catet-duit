/**
 * kategori.model.js — model Naive Bayes buat nebak kategori struk (bukan "model data", tapi model machine learning).
 *
 * Nebak kategori dari kata-kata di struk (nama toko, nama barang, catatan transfer).
 * Belajar dari: keterangan transaksi lu yang udah ada + isi struk di Log Baca.
 * Dihitung langsung tiap baca struk dari data terbaru (nggak perlu dilatih ulang / disimpen). Murni: nggak nyentuh sheet.
 */

// Kata yang ada di hampir semua struk / nggak ngasih petunjuk kategori
const KATA_ABAIKAN_KATEGORI = [
  'TOTAL', 'SUBTOTAL', 'SUB', 'TUNAI', 'KEMBALI', 'KEMBALIAN', 'BAYAR', 'PEMBAYARAN', 'HARGA', 'QTY', 'PPN', 'DPP',
  'DISKON', 'DISC', 'JUMLAH', 'ITEM', 'ITEMS', 'KASIR', 'STRUK', 'NOTA', 'TERIMA', 'KASIH', 'TERIMAKASIH', 'TGL',
  'TANGGAL', 'JAM', 'WAKTU', 'NPWP', 'TELP', 'TLP', 'PHONE', 'JALAN', 'CASH', 'DEBIT', 'KREDIT', 'CREDIT', 'CARD',
  'KARTU', 'MEMBER', 'POIN', 'POINT', 'SALDO', 'NOMOR', 'TRANSAKSI', 'TRX', 'REF', 'KODE', 'NON', 'TAX', 'DAN',
  'YANG', 'THE', 'AND', 'FOR', 'ANDA', 'SELAMAT', 'DATANG', 'KUNJUNGAN', 'LAYANAN', 'KONSUMEN', 'CUSTOMER', 'CARE',
  'WWW', 'COM', 'HTTP', 'HTTPS', 'IDR', 'PCS', 'BUAH', 'NPWP', 'EMAIL', 'NOMOR', 'CHANGE', 'AMOUNT',
  // Tulisan layar e-wallet (ShopeePay, GoPay, dll.): ada di semua struk, apa pun kategorinya.
  // Harus 1 kata per item, soalnya teks struk dipecah per kata dulu baru dicocokin.
  'RINCIAN', 'DETAIL', 'BERHASIL', 'SUKSES', 'SELESAI', 'STATUS', 'PESANAN', 'ORDER', 'SALIN', 'METODE', 'NAMA',
  'PENGAKUISISI', 'SPLIT', 'BILL', 'SHOPEEPAY', 'GOPAY', 'OVO', 'LINKAJA', 'QRIS',
  // Tulisan layar m-banking. Layar bank udah dipotong jadi catatan + tujuan doang (StrukParser.teksKategori),
  // ini jaga-jaga buat layar lain yang mirip. "TAGIHAN" juga: muncul di "Total Tagihan" restoran & VA, bukan cuma tagihan.
  'TRANSFER', 'REKENING', 'TUJUAN', 'PENERIMA', 'PENGIRIM', 'JENIS', 'MATA', 'UANG', 'ASAL', 'NOMINAL', 'BERITA',
  'CATATAN', 'KETERANGAN', 'REFERENSI', 'INDONESIAN', 'RUPIAH', 'VIRTUAL', 'ACCOUNT', 'PRODUK', 'SUMBER', 'DANA',
  'LOKASI', 'MERCHANT', 'TERMINAL', 'RRN', 'PAN', 'BIAYA', 'BANK', 'BNI', 'BRI', 'BSI', 'MANDIRI', 'CIMB', 'GRUP',
  'TAHAPAN', 'FAST', 'TAGIHAN', 'DARI',
  // Nama bulan & hari: ada di tanggal semua struk, bukan petunjuk kategori ("DES" bikin semua struk Desember mirip)
  'JAN', 'FEB', 'PEB', 'MAR', 'APR', 'MEI', 'MAY', 'JUN', 'JUL', 'AGU', 'AGS', 'AUG', 'SEP', 'OKT', 'OCT', 'NOV', 'NOP',
  'DES', 'DEC', 'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER',
  'DESEMBER', 'JANUARY', 'FEBRUARY', 'MARCH', 'JUNE', 'JULY', 'AUGUST', 'OCTOBER', 'DECEMBER',
  'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'MINGGU',
];
const SET_ABAIKAN_KATEGORI = new Set(KATA_ABAIKAN_KATEGORI);

const KategoriModel = {
  /** Teks → daftar kata unik yang berguna buat nebak kategori. */
  token(teks) {
    const hasil = new Set();
    String(teks || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').split(' ').forEach((k) => {
      if (k.length < 3) return;
      const huruf = (k.match(/[A-Z]/g) || []).length;
      if (huruf < 2 || huruf < k.length - huruf) return; // angka / kode campur angka
      if (/\d/.test(k) && k.length >= 6) return; // kode transaksi kayak ATX7QW2E9R4TZ
      if (SET_ABAIKAN_KATEGORI.has(k)) return;
      if (/BCA/.test(k) || /^[A-Z]{0,2}CA$/.test(k)) return; // logo BCA yang kebaca OCR: BCA, SCA, TCA, BCARCA, ...
      hasil.add(k);
    });
    return Array.from(hasil);
  },

  /**
   * Latih model dari:
   *  - riwayat transaksi Pengeluaran (kata-kata di keterangan → kategori)
   *  - Log Baca struk (kata-kata di struk → kategori yang akhirnya disimpen)
   * Cuma kategori yang masih ada di sheet Kategori yang dipakai.
   */
  latih(kategoriList, riwayat, log) {
    const ada = new Set(kategoriList || []);
    const model = { kelas: {}, vocab: new Set(), n: 0 };
    const tambah = (kategori, teks) => {
      if (!ada.has(kategori)) return;
      const token = KategoriModel.token(teks);
      if (!token.length) return;
      const k = model.kelas[kategori] || (model.kelas[kategori] = { dok: 0, kata: {}, total: 0 });
      k.dok++;
      model.n++;
      token.forEach((t) => {
        k.kata[t] = (k.kata[t] || 0) + 1;
        k.total++;
        model.vocab.add(t);
      });
    };
    (riwayat || []).forEach((t) => {
      if (t.tipe === 'Pengeluaran') tambah(t.kategori, t.keterangan);
    });
    (log || []).forEach((l) => {
      if (l.akhir && l.akhir.tipe !== 'Pemasukan') tambah(l.akhir.kategori, l.teks); // uang masuk: kategorinya beda
    });
    return model;
  },

  /** { kategori, yakin (0–1), contoh (jumlah contoh kategori itu), kataDikenal } */
  prediksi(model, teks) {
    const kosong = { kategori: '', yakin: 0, contoh: 0, kataDikenal: 0 };
    const token = KategoriModel.token(teks).filter((t) => model.vocab.has(t)); // kata yang belum pernah dilihat dilewat
    const kelas = Object.keys(model.kelas);
    if (!token.length || kelas.length < 2) return Object.assign(kosong, { kataDikenal: token.length });

    const V = model.vocab.size;
    const skor = kelas.map((nama) => {
      const k = model.kelas[nama];
      let s = Math.log((k.dok + 1) / (model.n + kelas.length)); // seberapa sering kategori ini
      token.forEach((t) => {
        s += Math.log(((k.kata[t] || 0) + 1) / (k.total + V)); // seberapa sering kata ini di kategori itu
      });
      return { nama: nama, s: s };
    });
    const maks = Math.max.apply(null, skor.map((x) => x.s));
    const jumlah = skor.reduce((a, x) => a + Math.exp(x.s - maks), 0);
    skor.forEach((x) => (x.p = Math.exp(x.s - maks) / jumlah));
    skor.sort((a, b) => b.p - a.p);
    return {
      kategori: skor[0].nama,
      yakin: Math.round(skor[0].p * 100) / 100,
      contoh: model.kelas[skor[0].nama].dok,
      kataDikenal: token.length,
    };
  },

  /**
   * Gabungin tebakan aturan & model (keputusan "hybrid"):
   *  1. riwayat toko yang sama persis → paling bisa dipercaya, tetap menang
   *  2. model yakin (>= YAKIN_MIN) & kategorinya punya cukup contoh → model
   *  3. selain itu → aturan (kata kunci)
   */
  putuskan(aturan, model) {
    if (aturan.dari === 'riwayat') return aturan;
    if (model.kategori && model.yakin >= BELAJAR_TRANSAKSI.YAKIN_MIN && model.contoh >= BELAJAR_TRANSAKSI.MIN_DOK_KATEGORI) {
      return { kategori: model.kategori, dari: 'model', yakin: model.yakin };
    }
    return aturan;
  },
};
