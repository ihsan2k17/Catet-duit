/**
 * Dashboard.js — data buat halaman dashboard (rekap harian / bulanan / tahunan).
 *
 * Nggak ada sheet rekap terpisah: semua dihitung langsung dari sheet Transaksi.
 * Tambah / ubah / hapus transaksi → dashboard otomatis ikut berubah, angkanya nggak bakal beda.
 *
 * Transaksi yang dihitung: Tanggal berisi tanggal, Jumlah > 0, dan
 *   - Transaksi:Bersama = FALSE → cuma yang kolom Email-nya = email user yang login
 *   - Transaksi:Bersama = TRUE  → semua transaksi
 */

const FORMAT_PERIODE = { harian: 'yyyy-MM-dd', bulanan: 'yyyy-MM', tahunan: 'yyyy' };
const POLA_PERIODE = {
  harian: /^\d{4}-\d{2}-\d{2}$/,
  bulanan: /^\d{4}-\d{2}$/,
  tahunan: /^\d{4}$/,
};

/**
 * mode    : 'harian' | 'bulanan' | 'tahunan'
 * periode : '2026-12-10' | '2026-12' | '2026'  (kosong = periode sekarang)
 */
function ambilDashboard(token, mode, periode) {
  const user = wajibAkses_(token, 'dashboard');
  if (!FORMAT_PERIODE[mode]) mode = 'harian';

  const kini = new Date();
  const sekarang = {};
  Object.keys(FORMAT_PERIODE).forEach((m) => {
    sekarang[m] = Utilities.formatDate(kini, CONFIG.TIMEZONE, FORMAT_PERIODE[m]);
  });
  if (!POLA_PERIODE[mode].test(String(periode || ''))) periode = sekarang[mode];

  const list = transaksiUser_(user).filter((t) => t.tanggal.indexOf(periode) === 0);
  const keluar = list.filter((t) => t.tipe === 'Pengeluaran');
  const masuk = list.filter((t) => t.tipe === 'Pemasukan');
  const jumlahkan = (arr) => arr.reduce((s, t) => s + t.jumlah, 0);

  const perKategori = {};
  keluar.forEach((t) => {
    perKategori[t.kategori] = (perKategori[t.kategori] || 0) + t.jumlah;
  });

  let log;
  if (mode === 'harian') {
    // Log transaksi hari itu, yang terakhir dicatat paling atas.
    log = list
      .sort((a, b) => b.urut - a.urut || b.baris - a.baris)
      .map((t) => ({
        keterangan: t.keterangan,
        kategori: t.kategori,
        tipe: t.tipe,
        jumlah: t.jumlah,
        akun: t.akun,
      }));
  } else {
    // Bulanan → rekap per hari. Tahunan → rekap per bulan.
    log = rekapPer_(list, mode === 'bulanan' ? 10 : 7);
  }

  return {
    mode: mode,
    periode: periode,
    sekarang: sekarang,
    totalKeluar: jumlahkan(keluar),
    totalMasuk: jumlahkan(masuk),
    jumlahTransaksi: list.length,
    perKategori: Object.keys(perKategori)
      .map((k) => ({ kategori: k, total: perKategori[k] }))
      .sort((a, b) => b.total - a.total),
    log: log,
  };
}

function AmbilDashboardSaham(token, mode, periode) {
  const user = wajibAkses_(token, 'dashboard');
  if (!FORMAT_PERIODE[mode]) mode = 'harian';

  const kini = new Date();
  const sekarang = {};
  Object.keys(FORMAT_PERIODE).forEach((m) => {
    sekarang[m] = Utilities.formatDate(kini, CONFIG.TIMEZONE, FORMAT_PERIODE[m]);
  });
  if (!POLA_PERIODE[mode].test(String(periode || ''))) periode = sekarang[mode];

  const semua = transaksiSahamUser_(user);
  const adaRiwayat = semua.length > 0;
  const jumlahkan = (arr) => arr.reduce((s, t) => s + t.jumlah, 0);
  const jumlahLot = (arr) => arr.reduce((s, t) => s + t.lot, 0);
  const list = semua.filter((t) => t.tanggal.indexOf(periode) === 0);
  const pembelian = list.filter((t) => t.jenis === 'Pembelian');
  const penjualan = list.filter((t) => t.jenis === 'Penjualan');
  const perJenis = {};

  semua.forEach((t) => {
    const kode = String(t.jenisSaham || '').trim();
    if (!kode) return;

    if (!perJenis[kode]) {
      perJenis[kode] = {
        jenisSaham: kode,
        totalPembelian: 0,
        totalPenjualan: 0,
        totalLot:0,
      };
    }

    if (t.jenis === 'Pembelian') {
      perJenis[kode].totalPembelian += t.jumlah;
      perJenis[kode].totalLot += t.lot;
    }

    if (t.jenis === 'Penjualan') {
      perJenis[kode].totalPenjualan += t.jumlah;
      perJenis[kode].totalLot -= t.lot;
    }
  });

  const ringkasanSaham = Object.keys(perJenis)
    .sort()
    .map((k) => perJenis[k]);
  let log;
  if (mode === 'harian') {
    // Log transaksi hari itu, yang terakhir dicatat paling atas.
    log = list
      .sort((a, b) => b.urut - a.urut || b.baris - a.baris)
      .map((t) => ({
        jenisSaham: t.jenisSaham,
        jenis: t.jenis,
        jumlah: t.jumlah,
        lot: t.lot,
        user: t.user,
      }));
  } else {
    // Bulanan → rekap per hari. Tahunan → rekap per bulan.
    log = rekapPer_(list, mode === 'bulanan' ? 10 : 7);
  }

  return {
    mode, periode, sekarang,
    adaRiwayat,
    totalPembelian: jumlahkan(pembelian),
    totalPenjualan: jumlahkan(penjualan),
    totalLot: jumlahLot(pembelian) - jumlahLot(penjualan),
    jumlahTransaksi: list.length,
    perJenis: ringkasanSaham,
    log
  };
}

/**
 * Ringkasan reksadana buat dashboard. Cuma transaksi milik user yang login (portfolio reksadana per user).
 * mode / periode sama kayak ambilDashboard.
 *
 * Pembelian / penjualan dibedain dari kolom "arah" jenis transaksi di Data Master:
 *   arah Masuk = pembelian, arah Keluar = penjualan. Jenis tanpa arah (mis. Dividen) nggak masuk total.
 *
 * Balikin:
 *   totalPembelian, totalPenjualan, jumlahTransaksi, log  → ikut periode ‹ ›
 *   perPortfolio, perJenis, totalModal                    → semua waktu (isi portfolio saat ini)
 *   perProduk                                             → rincian tiap produk, buat popup pas card portfolio diklik
 */
function ambilDashboardReksadana(token, mode, periode) {
  const user = wajibAkses_(token, 'dashboard');
  if (!FORMAT_PERIODE[mode]) mode = 'harian';

  const kini = new Date();
  const sekarang = {};
  Object.keys(FORMAT_PERIODE).forEach((m) => {
    sekarang[m] = Utilities.formatDate(kini, CONFIG.TIMEZONE, FORMAT_PERIODE[m]);
  });
  if (!POLA_PERIODE[mode].test(String(periode || ''))) periode = sekarang[mode];

  const semua = transaksiReksadanaUser_(user);

  // 1. Ambil transaksi di periode ini, sekalian jumlahin pembelian & penjualan
  const list = [];
  let totalPembelian = 0;
  let totalPenjualan = 0;
  for (let i = 0; i < semua.length; i++) {
    const t = semua[i];
    if (t.tanggal.indexOf(periode) !== 0) continue; // bukan periode ini
    list.push(t);
    if (t.arah === 'Masuk') totalPembelian += t.jumlahUang;
    if (t.arah === 'Keluar') totalPenjualan += t.jumlahUang;
  }

  // 2. Log. Harian: daftar transaksi hari itu. Bulanan: rekap per hari. Tahunan: rekap per bulan.
  let log = [];
  if (mode === 'harian') {
    // Baris sheet makin bawah = makin baru dicatat → yang terakhir dicatat paling atas
    list.sort(function (a, b) {
      return b.baris - a.baris;
    });
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      log.push({
        jenisTransaksi: t.jenisTransaksi,
        arah: t.arah,
        portfolio: t.portfolio,
        jenisReksadana: t.jenisReksadana,
        produkReksadana: t.produkReksadana,
        jumlahUang: t.jumlahUang,
        jumlahUnit: t.jumlahUnit,
        nav: t.jumlahNav,
      });
    }
  } else {
    log = rekapReksadanaPer_(list, mode === 'bulanan' ? 10 : 7);
  }

  // 3. Card: modal yang masih ketanam (semua waktu), dikelompokin per portfolio & per jenis reksadana
  const isi = isiReksadanaPerProduk_(semua);
  let totalModal = 0;
  for (let i = 0; i < isi.length; i++) {
    totalModal += isi[i].modal;
  }
  isi.sort(function (a, b) {
    return b.modal - a.modal; // modal terbesar di atas
  });

  return {
    mode: mode,
    periode: periode,
    sekarang: sekarang,
    adaRiwayat: semua.length > 0,
    totalPembelian: totalPembelian,
    totalPenjualan: totalPenjualan,
    jumlahTransaksi: list.length,
    log: log,
    totalModal: totalModal,
    perPortfolio: kelompokModalReksadana_(isi, 'portfolio'),
    perJenis: kelompokModalReksadana_(isi, 'jenisReksadana'),
    perProduk: isi,
  };
}

/** Semua transaksi yang boleh dilihat user ini, tanggalnya udah jadi teks 'yyyy-MM-dd'. */
function transaksiUser_(user) {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
  if (!sh || sh.getLastRow() < 2) return [];

  const data = sh.getDataRange().getValues();
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const ambil = pembacaKolom_(h);
  const bersama = settingBool_('Transaksi:Bersama');
  const email = String(user.email).trim().toLowerCase();

  const hasil = [];
  for (let r = 1; r < data.length; r++) {
    const b = data[r];
    const tgl = ambil(b, 'tanggal');
    const jumlah = Number(ambil(b, 'jumlah'));
    if (!isTanggal_(tgl) || !(jumlah > 0)) continue;

    const pemilik = String(ambil(b, 'email') || '').trim().toLowerCase();
    if (!bersama && pemilik !== email) continue;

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
      pemilik: pemilik,
      urut: isTanggal_(dibuat) ? dibuat.getTime() : 0,
      baris: r,
    });
  }
  return hasil;
}

/** semua transaksi saham yang boleh dilihat user ini, tanggalnya udah jadi teks 'yyyy-MM-dd'. */
function transaksiSahamUser_(user) {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.SAHAMTRANSAKSI.name);
  if(!sh || sh.getLastRow() < 2) return [];

  const data = sh.getDataRange().getValues();
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const ambil = pembacaKolom_(h);
  const bersama = settingBool_('Transaksi:Bersama');
  const email = String(user.email).trim().toLowerCase();
  const hasil = [];
  for(let r = 1; r < data.length; r++) {
    const b = data[r];
    const tgl = ambil(b, 'tanggal');
    const jumlah = Number(ambil(b, 'total harga dalam lot'));
    const lot = Number(ambil(b, 'satuan lot'));
    if(!isTanggal_(tgl) || !(jumlah > 0)) continue;

    const pemilik = String(ambil(b, 'user') || '').trim().toLowerCase();
    if (!bersama && pemilik !== email) continue;

    const dibuat = ambil(b, 'tanggal');
    hasil.push({
      tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      jenisSaham: String(ambil(b, 'jenis saham') || ''),
      jenis: String(ambil(b, 'jenis') || 'Lainnya'),
      jumlah: jumlah,
      lot: lot,
      user: String(ambil(b, 'user') || ''),
      urut: isTanggal_(dibuat) ? dibuat.getTime() : 0,
      baris: r,
    });
  }

  return hasil;
}

/**
 * Semua transaksi reksadana milik user ini, tanggalnya udah jadi teks 'yyyy-MM-dd'.
 * Nggak ikut setting Transaksi:Bersama, soalnya portfolio reksadana emang per user.
 */
function transaksiReksadanaUser_(user) {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.REKSADANATRANSAKSI.name);
  if (!sh || sh.getLastRow() < 2) return [];

  const data = sh.getDataRange().getValues();
  const h = data[0].map((x) => String(x).trim().toLowerCase());
  const ambil = pembacaKolom_(h);
  const master = masterReksadana_(false); // buat tahu arah tiap jenis transaksi (ada di ReksadanaTransaksi.js)
  const email = String(user.email).trim().toLowerCase();

  const hasil = [];
  for (let r = 1; r < data.length; r++) {
    const b = data[r];
    const pemilik = String(ambil(b, 'user') || '').trim().toLowerCase();
    if (pemilik !== email) continue;

    const tgl = ambil(b, 'tanggal');
    if (!isTanggal_(tgl)) continue;

    const jenisTransaksi = String(ambil(b, 'jenis transaksi') || '').trim();
    hasil.push({
      tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      portfolio: String(ambil(b, 'portfolio') || '').trim(),
      jenisReksadana: String(ambil(b, 'jenis reksadana') || '').trim(),
      produkReksadana: String(ambil(b, 'produk reksadana') || '').trim(),
      jenisTransaksi: jenisTransaksi || 'Lainnya',
      arah: arahJenisReksadana_(jenisTransaksi, master), // 'Masuk' / 'Keluar' / '' (ada di ReksadanaTransaksi.js)
      jumlahUang: Number(ambil(b, 'jumlah uang')) || 0,
      jumlahUnit: Number(ambil(b, 'jumlah unit')) || 0,
      jumlahNav: Number(ambil(b, 'nav')) || 0,
      baris: r + 1, // nomor baris di sheet
    });
  }
  return hasil;
}

/**
 * Sisa unit & modal tiap produk di tiap portfolio.
 * Dihitung pakai hitungProdukReksadana_ (rata-rata harga beli, ada di ReksadanaTransaksi.js),
 * jadi angkanya sama kayak ringkasan per produk di halaman Reksadana.
 * Balikin [{ portfolio, produkReksadana, jenisReksadana, unit, modal, hargaRataRata, keuntungan, jumlahTransaksi }].
 * Produk yang udah dijual semua nggak ikut.
 */
function isiReksadanaPerProduk_(semua) {
  // Kelompokin dulu: kelompok[portfolio][produk] = daftar transaksi produk itu
  const kelompok = {};
  for (let i = 0; i < semua.length; i++) {
    const t = semua[i];
    if (!t.arah) continue; // jenis tanpa arah (mis. Dividen) nggak ngubah unit
    const portfolio = t.portfolio || 'Tanpa portfolio';
    if (!kelompok[portfolio]) kelompok[portfolio] = {};
    if (!kelompok[portfolio][t.produkReksadana]) kelompok[portfolio][t.produkReksadana] = [];
    kelompok[portfolio][t.produkReksadana].push({
      tanggal: t.tanggal,
      baris: t.baris,
      arah: t.arah,
      uang: t.jumlahUang,
      unit: t.jumlahUnit,
      jenisReksadana: t.jenisReksadana,
    });
  }

  // Hitung tiap produk
  const hasil = [];
  const daftarPortfolio = Object.keys(kelompok);
  for (let p = 0; p < daftarPortfolio.length; p++) {
    const portfolio = daftarPortfolio[p];
    const daftarProduk = Object.keys(kelompok[portfolio]);
    for (let k = 0; k < daftarProduk.length; k++) {
      const produk = daftarProduk[k];
      const transaksi = kelompok[portfolio][produk];
      const hitung = hitungProdukReksadana_(transaksi);
      if (hitung.unit <= SISA_UNIT_NOL) continue; // udah dijual semua

      hasil.push({
        portfolio: portfolio,
        produkReksadana: produk,
        jenisReksadana: transaksi[transaksi.length - 1].jenisReksadana || 'Tanpa jenis',
        unit: bulatkan_(hitung.unit, DESIMAL_REKSADANA),
        modal: Math.round(hitung.modal),
        hargaRataRata: bulatkan_(hitung.modal / hitung.unit, DESIMAL_REKSADANA), // rata-rata harga beli per unit
        keuntungan: hitung.keuntunganTotal, // untung / rugi dari penjualan yang udah kejadian
        jumlahTransaksi: transaksi.length,
      });
    }
  }
  return hasil;
}

/**
 * Jumlahin modal per kelompok. field = 'portfolio' atau 'jenisReksadana'.
 * Balikin [{ nama, modal, produk: [nama produk] }], modal terbesar di atas.
 */
function kelompokModalReksadana_(isi, field) {
  const peta = {};
  const urutan = [];
  for (let i = 0; i < isi.length; i++) {
    const x = isi[i];
    const nama = x[field];
    if (!peta[nama]) {
      peta[nama] = { nama: nama, modal: 0, produk: [] };
      urutan.push(nama);
    }
    peta[nama].modal += x.modal;
    // Produk yang sama di 2 portfolio cuma dihitung 1 kali
    if (peta[nama].produk.indexOf(x.produkReksadana) < 0) peta[nama].produk.push(x.produkReksadana);
  }

  const hasil = [];
  for (let i = 0; i < urutan.length; i++) {
    hasil.push(peta[urutan[i]]);
  }
  hasil.sort(function (a, b) {
    return b.modal - a.modal;
  });
  return hasil;
}

/** Rekap transaksi reksadana per potongan tanggal (10 = per hari, 7 = per bulan), terbaru di atas. */
function rekapReksadanaPer_(list, panjang) {
  const peta = {};
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const kunci = t.tanggal.slice(0, panjang);
    if (!peta[kunci]) peta[kunci] = { periode: kunci, pembelian: 0, penjualan: 0, jumlah: 0 };
    if (t.arah === 'Masuk') peta[kunci].pembelian += t.jumlahUang;
    if (t.arah === 'Keluar') peta[kunci].penjualan += t.jumlahUang;
    peta[kunci].jumlah += 1;
  }

  const kunciUrut = Object.keys(peta).sort().reverse();
  const hasil = [];
  for (let i = 0; i < kunciUrut.length; i++) {
    hasil.push(peta[kunciUrut[i]]);
  }
  return hasil;
}

/** Kelompokin per potongan tanggal (10 = per hari, 7 = per bulan), terbaru di atas. */
function rekapPer_(list, panjang) {
  const peta = {};
  list.forEach((t) => {
    const k = t.tanggal.slice(0, panjang);
    const x = peta[k] || (peta[k] = { periode: k, keluar: 0, masuk: 0, jumlah: 0 });
    if (t.tipe === 'Pengeluaran') x.keluar += t.jumlah;
    else if (t.tipe === 'Pemasukan') x.masuk += t.jumlah;
    x.jumlah++;
  });
  return Object.keys(peta)
    .sort()
    .reverse()
    .map((k) => peta[k]);
}

function isTanggal_(v) {
  return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
}

/**
 * Bikin fungsi ambil(baris, 'nama kolom') buat header h (h = baris header, udah huruf kecil).
 * Kolom yang nggak ada → ''. Pakainya: const ambil = pembacaKolom_(h); ambil(b, 'tanggal')
 */
function pembacaKolom_(h) {
  return function (baris, nama) {
    const posisi = h.indexOf(String(nama).toLowerCase());
    if (posisi < 0) return '';
    return baris[posisi];
  };
}
