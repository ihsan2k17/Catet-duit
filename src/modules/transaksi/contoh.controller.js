/**
 * contoh.controller.js — data contoh buat nyobain dashboard. Jalanin dari editor Apps Script (dropdown Run).
 *
 *   isiContohTransaksi()   → isi transaksi 120 hari terakhir buat tiap user aktif.
 *                            Kategorinya diambil dari sheet Kategori, kolom Catatan = "contoh".
 *   hapusContohTransaksi() → hapus semua transaksi yang Catatan-nya "contoh". Transaksi asli lu nggak kesentuh.
 */

function isiContohTransaksi() {
  AuthService.hanyaPemilik();
  const hasil = ContohService.isi();
  console.log(hasil.jumlah + ' transaksi contoh ditambahin buat: ' + hasil.emails.join(', '));
}

function hapusContohTransaksi() {
  AuthService.hanyaPemilik();
  console.log(ContohService.hapus() + ' transaksi contoh dihapus.');
}
