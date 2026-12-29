/**
 * belajar.controller.js — laporan lapisan belajar. Jalanin dari editor Apps Script (dropdown Run),
 * hasilnya di "Log eksekusi".
 */

/** Log Baca struk: berapa yang dicatat, field mana yang sering salah, status model kategori per user. */
function laporanBelajar() {
  AuthService.hanyaPemilik();
  BelajarStrukService.laporan().forEach((baris) => console.log(baris));
}

/** Log Baca Saham: seberapa sering tiap field (kode, jenis, tanggal, lot, harga, fee) kebaca bener. */
function laporanBelajarSaham() {
  AuthService.hanyaPemilik();
  BelajarSahamService.laporan().forEach((baris) => console.log(baris));
}

/** Log Baca Reksadana: seberapa sering tiap field (jenis, produk, tanggal, uang, NAV, unit) kebaca bener. */
function laporanBelajarReksadana() {
  AuthService.hanyaPemilik();
  BelajarReksadanaService.laporan().forEach((baris) => console.log(baris));
}
