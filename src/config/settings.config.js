/**
 * settings.config.js — setting yang bisa diubah TANPA clasp push (mirip appsettings.json di .NET).
 *
 * Nilainya dibaca dari sheet "settings" (kolom: key | value | keterangan), lewat SettingsRepository
 * (core/settings.repository.js). Kalau key-nya nggak ada / value-nya kosong di sheet, yang dipakai default di bawah.
 * Format key "Grup:Nama", sama kayak konfigurasi .NET (mis. "Auth:SesiMenit").
 *
 * Nambah setting baru:
 *   1. Tambahin di DEFAULT_SETTINGS.
 *   2. Baca di kode: SettingsRepository.ambil('Grup:Nama') / .angka(...) / .bool(...).
 *   3. clasp push, terus jalanin setup → key baru otomatis muncul di sheet settings
 *      (value yang udah lu ubah di sheet nggak bakal ditimpa).
 *
 * Yang RAHASIA (pepper, API key, token) jangan taruh di sini, taruh di Script Properties.
 */

const DEFAULT_SETTINGS = {
  'Auth:SesiMenit': {
    value: 360,
    ket: 'Lama sesi login, dalam menit (maksimal 360 = 6 jam)',
  },
  'Auth:MaksGagal': {
    value: 5,
    ket: 'Salah password berapa kali sebelum akun dikunci sementara',
  },
  'Auth:KunciMenit': {
    value: 10,
    ket: 'Lama akun dikunci (menit) setelah kebanyakan salah password',
  },
  'Auth:MinPassword': {
    value: 8,
    ket: 'Panjang minimal password pas daftar',
  },
  'Register:Buka': {
    value: true,
    ket: 'TRUE = orang boleh daftar sendiri. FALSE = halaman daftar ditutup',
  },
  'Register:LangsungAktif': {
    value: false,
    ket: 'TRUE = akun baru langsung bisa login. FALSE = nunggu admin centang isactive di sheet users',
  },
  'Transaksi:Bersama': {
    value: false,
    ket: 'TRUE = semua user lihat semua transaksi (dompet bareng). FALSE = tiap user cuma lihat transaksinya sendiri',
  },
  'Register:RoleDefault': {
    value: 'user',
    ket: 'Role buat akun yang daftar sendiri (harus salah satu dari CONFIG.ROLE)',
  },
  'Struk:ModelKategori': {
    value: 'otomatis',
    ket: 'Model ML tebak kategori struk. otomatis = dipakai kalau udah kebukti akurat (dari Log Baca), aktif = selalu dipakai, mati = nggak dipakai',
  },
};
