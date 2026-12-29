/**
 * config.js — semua pengaturan yang nentuin bentuk spreadsheet Catet Duit (dulu di Setup.js).
 *
 * Ubah di sini (nama sheet, kolom, kategori awal, role, dll.) → clasp push → jalanin setupSpreadsheet()
 * dari editor (atau tombol di halaman Setup). Sheet yang udah ada dipakai ulang, data lama nggak dihapus.
 * Yang dibaca pas request (CONFIG.SHEETS.xxx.name dll.) langsung kepakai abis clasp push + versi deployment baru.
 */

const CONFIG = {
  // Mau pakai spreadsheet yang sudah ada? Isi ID-nya (ambil dari URL: .../spreadsheets/d/<ID>/edit).
  // Kosongin aja kalau mau script bikinin spreadsheet baru otomatis.
  SPREADSHEET_ID: '',
  NAMA_FILE: 'Catet Duit',

  TIMEZONE: 'Asia/Jakarta',
  LOCALE: 'id_ID',

  SHEETS: {
    SAHAMTRANSAKSI:{
      name: 'Saham Transaksi',
      headers: ['tanggal', 'tahun', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'total harga dalam lot', 'ppn', 'wd','user'],
      widths: [110, 80, 120, 200, 150, 120, 140, 140, 80, 80],
    },
    MASTERJENISTRANSAKSI:{
      name:'Master Jenis Transaksi',
      // arah: Masuk = saham bertambah (+), Keluar = saham berkurang (−).
      // Kolom baru selalu ditaruh paling belakang biar data lama nggak geser.
      headers: ['jenis id', 'jenis', 'keterangan', 'arah'],
      widths: [200, 150, 120, 90],
    },
    MASTERJENISSAHAMTRANSAKSI : {
      name:'Master Jenis Saham',
      headers: ['jenis saham id', 'jenis saham', 'keterangan'],
      widths: [200, 150, 120],
    },
    REKSADANATRANSAKSI:{
      name:'Reksadana Transaksi',
      headers:['tanggal','tahun', 'jenis transaksi', 'portfolio', 'jenis reksadana','produk reksadana', 'jumlah uang', 'nav', 'jumlah unit', 'keuntungan', 'user'],
      widths:[110, 80, 120, 200, 150, 150, 140, 140, 140, 140, 200],
    },
    MASTERPORTFOLIOTRANSAKSI: {
      name:'Master Portfolio',
      // user = pemilik portfolio (tiap user punya portfolio sendiri)
      headers: ['portfolio id', 'portfolio', 'keterangan', 'user'],
      widths: [200, 150, 120, 200],
    },
    MASTERJENISREKSADANATRANSAKSI:{
      name:'Master Jenis Reksadana',
      headers:['jenis reksadana id', 'jenis reksadana', 'keterangan'],
      widths:[200, 150, 120],
    },
    MASTERPRODUCTREKSADANATRANSAKSI: {
      name:'Master Product Reksadana',
      headers: ['id', 'jenis reksadana', 'produk reksadana', 'keterangan'],
      widths: [200, 150, 150, 120],
    },
    TRANSAKSI: {
      name: 'Transaksi',
      // Kolom baru selalu ditaruh di belakang biar data lama nggak geser.
      // Email = pemilik transaksi, ID = buat edit/hapus nanti, Dibuat = kapan dicatat.
      headers: ['Tanggal', 'Keterangan', 'Kategori', 'Tipe', 'Jumlah', 'Akun', 'Catatan', 'Email', 'ID', 'Dibuat'],
      widths: [110, 240, 150, 110, 140, 120, 220, 200, 90, 140],
    },
    KATEGORI: {
      name: 'Kategori',
      headers: ['Kategori', 'Tipe'],
      widths: [180, 120],
    },
    USERS: {
      name: 'users',
      headers: ['email','password', 'role', 'isactive'],
      widths: [110, 110, 90, 60],
    },
    SETTINGS: {
      name: 'settings',
      headers: ['key', 'value', 'keterangan'],
      widths: [200, 120, 400],
    },
    MENU: {
      name: 'menu',
      headers: ['key', 'label', 'icon', 'role', 'urutan', 'aktif', 'parent'],
      widths: [140, 180, 60, 160, 70, 60, 140],
    },
    // Catatan koreksi hasil baca struk, bahan belajar model (lihat modules/belajar/belajar-struk.service.js)
    LOGBACA: {
      name: 'Log Baca',
      headers: ['waktu', 'user', 'sumber', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 70, 120, 400, 320, 320, 140],
    },
    // Catatan koreksi hasil baca screenshot order saham (lihat modules/belajar/belajar-saham.service.js)
    LOGBACASAHAM: {
      name: 'Log Baca Saham',
      headers: ['waktu', 'user', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 120, 400, 320, 320, 140],
    },
    // Catatan koreksi hasil baca screenshot reksadana (lihat modules/belajar/belajar-reksadana.service.js)
    LOGBACAREKSADANA: {
      name: 'Log Baca Reksadana',
      headers: ['waktu', 'user', 'baca id', 'teks', 'tebakan', 'hasil akhir', 'field salah'],
      widths: [150, 200, 120, 400, 320, 320, 140],
    },
  },

  TIPE: ['Pemasukan', 'Pengeluaran'],
  ARAH: ['Masuk', 'Keluar'], // pilihan kolom "arah" di Master Jenis Transaksi
  ROLE: ['admin', 'user'],

  // key = key halaman di frontend (frontend/src/app/routes.ts), role kosong = semua role boleh.
  // parent kosong = menu utama. parent diisi key menu lain = jadi sub menu (child) dari menu itu.
  // Menu yang punya sub menu = grup: nggak butuh halaman sendiri.
  // Key yang belum ada di sheet menu bakal ditambahin pas setupSpreadsheet (yang udah ada nggak diubah).
  MENU_AWAL: [
    // ['keuangan', 'Keuangan', '💰', '', 1, true, ''],
    // ['dashboard', 'Dashboard', '🏠', '', 1, true, 'keuangan'],
    // ['transaksi', 'Transaksi', '✏️', '', 2, true, 'keuangan'],
  ],

  // Cuma diisi kalau sheet Kategori masih kosong.
  KATEGORI_AWAL: [
    ['Gaji', 'Pemasukan'],
    ['Bonus', 'Pemasukan'],
    ['Makan & Minum', 'Pengeluaran'],
    ['Transportasi', 'Pengeluaran'],
    ['Belanja', 'Pengeluaran'],
    ['Tagihan', 'Pengeluaran'],
    ['Hiburan', 'Pengeluaran'],
    ['Lainnya', 'Pengeluaran'],
  ],

  FORMAT_TANGGAL: 'dd/mm/yyyy',
  FORMAT_RUPIAH: '"Rp "#,##0',
  WARNA_HEADER: '#1f4e79',
};
