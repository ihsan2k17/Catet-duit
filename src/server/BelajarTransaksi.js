/**
 * BelajarTransaksi.js — lapisan "belajar" (hybrid machine learning) buat baca struk di halaman Transaksi.
 * Bagian screenshot saham ada di BelajarTransaksiSaham.js, fungsi umum di BelajarUmum.js.
 *
 * Aturan (regex) di Struk.js tetap jalan duluan. File ini nambahin:
 *
 *  1. CATATAN KOREKSI
 *     Pas struk dibaca, hasil tebakannya disimpen sementara (cache, 6 jam) + dapet "bacaId".
 *     Pas lu klik Simpan, server ngebandingin tebakan vs yang beneran disimpen, terus nyatet ke sheet
 *     "Log Baca": teks OCR (data pribadi disamarin), tebakan, hasil akhir, field mana yang salah.
 *     Itu bahan belajar model. Log Baca maksimal LOG_MAKS (1000) baris data: tiap nambah baris baru dan
 *     kelebihan, baris paling atas (paling lama) dihapus, sisanya naik. Sheet belum ada → dibikin otomatis.
 *
 *  2. NAIVE BAYES KATEGORI STRUK
 *     Nebak kategori dari kata-kata di struk (nama toko, nama barang).
 *     Belajar dari: keterangan transaksi lu yang udah ada + isi struk di Log Baca.
 *     Dihitung langsung tiap baca struk dari data terbaru (nggak perlu dilatih ulang / disimpen).
 *
 *     Mode bayangan: model nebak diem-diem & dicatat. Baru dipakai beneran kalau di N struk terakhir
 *     akurasinya lebih bagus dari aturan lama (lihat statusModelKategori_).
 *     Layar m-banking cuma diambil catatan + tujuannya (teksKategoriStruk_ di Struk.js).
 *     Bisa dipaksa nyala / mati lewat sheet settings, key "Struk:ModelKategori".
 *
 * Cek perkembangan: jalanin laporanBelajar() dari editor Apps Script, hasilnya di log eksekusi.
 */

const BELAJAR_TRANSAKSI = {
  LOG_MAKS: 1000, // Log Baca nyimpen maksimal 1000 baris data (+ 1 header); yang paling lama dihapus
  LOG_DIBACA: 1000, // baris log terakhir yang dibaca buat belajar
  MIN_CONTOH: 10, // minimal struk yang udah dinilai sebelum model boleh dipakai otomatis
  EVALUASI: 30, // akurasi dihitung dari N struk terakhir
  YAKIN_MIN: 0.7, // model cuma dipakai kalau yakin >= 70%
  MIN_DOK_KATEGORI: 3, // kategori tebakan minimal punya 3 contoh
  MIN_BEDA: 3, // model baru dianggap terbukti kalau udah minimal 3x mutusin beda dari aturan
};

/* ==================== 1. Catatan koreksi ==================== */

/**
 * Dipanggil simpanTransaksi (lewat catatHasilBacaTransaksi_) setelah data masuk → 1 baris di Log Baca.
 * akhir = yang beneran disimpen. Nggak pernah throw: kalau gagal, penyimpanan tetap sukses.
 */
function catatHasilBaca_(user, bacaId, akhir) {
  try {
    const ada = ambilBacaSementara_(user, bacaId, 'struk');
    if (!ada) return;
    const baca = ada.baca;
    tulisLogBaca_(CONFIG.SHEETS.LOGBACA, {
      'waktu': new Date(),
      'user': baca.email,
      'sumber': 'struk',
      'baca id': String(bacaId),
      'teks': teksAman_(baca.teks, BELAJAR_UMUM.TEKS_MAKS),
      'tebakan': JSON.stringify(baca.tebakan),
      'hasil akhir': JSON.stringify(akhir),
      'field salah': fieldSalah_(baca.tebakan || {}, akhir || {}).join(', '),
    }, BELAJAR_TRANSAKSI.LOG_MAKS);
    CacheService.getScriptCache().remove(ada.kunci); // 1 hasil baca = 1 catatan
  } catch (e) {
    console.warn('catatHasilBaca_: ' + e.message);
  }
}

/** Field struk yang tebakannya salah. Tipe cuma dinilai kalau tebakannya ada (catatan lama belum nebak tipe). */
function fieldSalah_(t, a) {
  const pasangan = [['jumlah', 'jumlah'], ['tanggal', 'tanggal'], ['kategori', 'kategori']];
  if (t.tipe) pasangan.push(['tipe', 'tipe']);
  return fieldBeda_(pasangan, t, a);
}

/** Catatan struk 1 user di Log Baca. Baris "saham" sisa versi lama dilewat. */
function bacaLogBaca_(email) {
  return bacaLog_(CONFIG.SHEETS.LOGBACA, email, BELAJAR_TRANSAKSI.LOG_DIBACA, (r, kol) => String(r[kol('sumber')] || 'struk') === 'struk');
}

/* ==================== 2. Naive Bayes kategori struk ==================== */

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
  // Tulisan layar m-banking. Layar bank udah dipotong jadi catatan + tujuan doang (teksKategoriStruk_ di Struk.js),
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

/** Teks → daftar kata unik yang berguna buat nebak kategori. */
function tokenKategori_(teks) {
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
}

/**
 * Latih model dari:
 *  - riwayat transaksi Pengeluaran (kata-kata di keterangan → kategori)
 *  - Log Baca struk (kata-kata di struk → kategori yang akhirnya disimpen)
 * Cuma kategori yang masih ada di sheet Kategori yang dipakai.
 */
function latihKategori_(kategoriList, riwayat, log) {
  const ada = new Set(kategoriList || []);
  const model = { kelas: {}, vocab: new Set(), n: 0 };
  const tambah = (kategori, teks) => {
    if (!ada.has(kategori)) return;
    const token = tokenKategori_(teks);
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
}

/** { kategori, yakin (0–1), contoh (jumlah contoh kategori itu), kataDikenal } */
function prediksiKategori_(model, teks) {
  const kosong = { kategori: '', yakin: 0, contoh: 0, kataDikenal: 0 };
  const token = tokenKategori_(teks).filter((t) => model.vocab.has(t)); // kata yang belum pernah dilihat dilewat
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
}

/**
 * Gabungin tebakan aturan & model (keputusan "hybrid"):
 *  1. riwayat toko yang sama persis → paling bisa dipercaya, tetap menang
 *  2. model yakin (>= YAKIN_MIN) & kategorinya punya cukup contoh → model
 *  3. selain itu → aturan (kata kunci)
 */
function putuskanKategori_(aturan, model) {
  if (aturan.dari === 'riwayat') return aturan;
  if (model.kategori && model.yakin >= BELAJAR_TRANSAKSI.YAKIN_MIN && model.contoh >= BELAJAR_TRANSAKSI.MIN_DOK_KATEGORI) {
    return { kategori: model.kategori, dari: 'model', yakin: model.yakin };
  }
  return aturan;
}

/**
 * Model boleh dipakai beneran?
 *  - setting "Struk:ModelKategori" = mati → nggak; aktif → selalu
 *  - otomatis (default) → kalau di N struk terakhir keputusan hybrid LEBIH akurat dari aturan, dan model udah
 *    minimal MIN_BEDA kali mutusin beda dari aturan. Seri nggak cukup: kalau model belum pernah mutusin apa-apa,
 *    akurasinya pasti sama persis kayak aturan, dan itu bukan bukti model bagus.
 * Struk uang masuk (Pemasukan) nggak dinilai: model cuma nebak kategori pengeluaran.
 */
function statusModelKategori_(log) {
  let mode = 'otomatis';
  try {
    mode = String(setting_('Struk:ModelKategori') || 'otomatis').trim().toLowerCase();
  } catch (e) {}
  const dinilai = (log || [])
    .filter((l) => l.akhir && l.akhir.kategori && l.akhir.tipe !== 'Pemasukan' && l.tebakan && 'kategoriHybrid' in l.tebakan)
    .slice(-BELAJAR_TRANSAKSI.EVALUASI);
  const akurasi = (field) => (dinilai.length ? dinilai.filter((l) => (l.tebakan[field] || '') === l.akhir.kategori).length / dinilai.length : 0);
  const hasil = {
    mode: mode,
    contoh: dinilai.length,
    beda: dinilai.filter((l) => (l.tebakan.kategoriHybrid || '') !== (l.tebakan.kategoriAturan || '')).length,
    akurasiHybrid: Math.round(akurasi('kategoriHybrid') * 100) / 100,
    akurasiAturan: Math.round(akurasi('kategoriAturan') * 100) / 100,
  };
  if (mode === 'mati') return Object.assign(hasil, { pakai: false, status: 'mati' });
  if (mode === 'aktif') return Object.assign(hasil, { pakai: true, status: 'aktif' });
  const terbukti = dinilai.length >= BELAJAR_TRANSAKSI.MIN_CONTOH && hasil.beda >= BELAJAR_TRANSAKSI.MIN_BEDA &&
    hasil.akurasiHybrid > hasil.akurasiAturan;
  return Object.assign(hasil, { pakai: terbukti, status: terbukti ? 'aktif' : 'bayangan' });
}

/**
 * Dipakai bacaStruk: tebakan aturan (dari Struk.js) + model → kategori yang dipakai.
 * Balikin { dipakai: { kategori, dari, yakin }, catatan: {...buat Log Baca}, status }
 */
function kategoriHybridStruk_(user, teks, aturan, kategoriList, riwayat) {
  let model = { kategori: '', yakin: 0, contoh: 0 };
  let hybrid = aturan;
  let status = { pakai: false, status: 'mati', contoh: 0 };
  try {
    const log = bacaLogBaca_(emailBelajar_(user));
    status = statusModelKategori_(log);
    if (status.status !== 'mati') {
      // Teks log dipotong sama kayak teks yang ditebak (layar bank → catatan + tujuan doang, teksKategoriStruk_)
      const logBelajar = log.map((l) => Object.assign({}, l, { teks: teksKategoriStruk_(l.teks) }));
      model = prediksiKategori_(latihKategori_(kategoriList, riwayat, logBelajar), teks);
      hybrid = putuskanKategori_(aturan, model);
    }
  } catch (e) {
    console.warn('kategoriHybridStruk_: ' + e.message);
  }
  const dipakai = status.pakai ? hybrid : aturan;
  return {
    dipakai: { kategori: dipakai.kategori || '', dari: dipakai.dari || '', yakin: dipakai.yakin || 0 },
    catatan: {
      kategoriAturan: aturan.kategori || '',
      kategoriModel: model.kategori,
      kategoriModelYakin: model.yakin,
      kategoriHybrid: hybrid.kategori || '',
    },
    status: { status: status.status, contoh: status.contoh },
  };
}

/* ==================== Laporan (jalanin dari editor) ==================== */

/**
 * Ringkasan dari sheet Log Baca: berapa struk yang udah dicatat, field mana yang paling sering salah,
 * dan status model kategori per user. Jalanin dari editor Apps Script → lihat "Log eksekusi".
 * Buat screenshot saham: laporanBelajarSaham() di BelajarTransaksiSaham.js.
 */
function laporanBelajar() {
  hanyaPemilik_();
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.LOGBACA.name);
  if (!sh || sh.getLastRow() < 2) return console.log('Log Baca masih kosong. Pakai baca struk terus Simpan dulu.');
  const per = ringkasLog_(sh.getDataRange().getValues(), (r, kol) => String(r[kol('sumber')] || 'struk') === 'struk');
  if (!Object.keys(per).length) return console.log('Belum ada catatan struk di Log Baca.');
  Object.keys(per).forEach((email) => {
    console.log(email + ' | struk: ' + teksRingkasLog_(per[email]));
    const st = statusModelKategori_(bacaLogBaca_(email));
    console.log('  Model kategori: ' + st.status + ' (dinilai ' + st.contoh + ' struk, hybrid ' + Math.round(st.akurasiHybrid * 100) +
      '% vs aturan ' + Math.round(st.akurasiAturan * 100) + '%, model beda dari aturan ' + st.beda + 'x; aktif kalau minimal ' +
      BELAJAR_TRANSAKSI.MIN_CONTOH + ' struk, beda minimal ' + BELAJAR_TRANSAKSI.MIN_BEDA + 'x, dan hybrid lebih akurat)');
  });
}
