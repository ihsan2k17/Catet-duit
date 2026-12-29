/**
 * struk.service.js — baca foto / PDF struk (OCR Google Drive), terus tebak total, tanggal, toko, tipe, kategori.
 *
 * Kategori ditebak gabungan aturan (StrukParser.tebakKategori: riwayat + kata kunci) dan model Naive Bayes
 * (modules/belajar). Tebakannya disimpen sementara (dapet bacaId); pas lu klik Simpan, tebakan vs yang beneran
 * disimpen dicatat ke Log Baca buat bahan belajar.
 */

const STRUK_TIPE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
const STRUK_MAKS_BYTE = 8 * 1024 * 1024;

const StrukService = {
  /** file: { nama, tipe, data (base64 tanpa "data:...;base64,") } */
  baca(user, file) {
    file = file || {};

    const tipe = String(file.tipe || '').toLowerCase();
    if (STRUK_TIPE.indexOf(tipe) < 0) {
      return { ok: false, pesan: 'Format file nggak didukung. Pakai foto (JPG/PNG) atau PDF.' };
    }
    let bytes;
    try {
      bytes = Utilities.base64Decode(String(file.data || ''));
    } catch (e) {
      return { ok: false, pesan: 'File-nya rusak, coba upload ulang.' };
    }
    if (!bytes.length) return { ok: false, pesan: 'File-nya kosong.' };
    if (bytes.length > STRUK_MAKS_BYTE) return { ok: false, pesan: 'File Terlalu Besar (maks 8 MB).' };
    if (!DriveRepository.aktif()) {
      return { ok: false, pesan: 'Fitur baca struk belum aktif: Drive API belum nyala. Cek appsscript.json, clasp push, terus kasih izin di editor.' };
    }

    const teks = DriveRepository.ocr(Utilities.newBlob(bytes, tipe, 'struk'));
    if (!teks.trim()) {
      return { ok: false, pesan: 'Nggak ada tulisan yang kebaca. Coba foto lebih terang, lurus, dan nggak goyang.' };
    }
    const hariIni = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const hasil = Object.assign({ ok: true, teks: teks.slice(0, 3000) }, StrukParser.bacaTeks(teks, hariIni));

    // Tebak kategori: aturan (riwayat + kata kunci) + model Naive Bayes (BelajarStrukService.kategoriHybrid).
    // Kalau gagal (sheet aneh dll.), hasil baca struk tetap dikirim.
    hasil.kategori = '';
    hasil.kategoriDari = '';
    hasil.kategoriYakin = 0;
    let catatanKategori = {};
    try {
      const daftar = KategoriRepository.daftar();
      if (hasil.tipe === 'Pemasukan') {
        // Uang masuk (gaji, transfer masuk): model cuma belajar kategori pengeluaran, jadi pakai kata kunci aja
        const k = StrukParser.tebakKategoriPemasukan(teks, daftar.Pemasukan || []);
        hasil.kategori = k.kategori;
        hasil.kategoriDari = k.dari;
      } else {
        const kategoriList = daftar.Pengeluaran || [];
        const riwayat = TransaksiService.milikUser(user);
        // Layar m-banking: yang dipakai cuma catatan + tujuan transfer, tulisan template bank dibuang
        const teksKategori = StrukParser.teksKategori(teks);
        const aturan = StrukParser.tebakKategori(teksKategori, hasil.toko, kategoriList, riwayat);
        const hybrid = BelajarStrukService.kategoriHybrid(user, teksKategori, aturan, kategoriList, riwayat);
        hasil.kategori = hybrid.dipakai.kategori;
        hasil.kategoriDari = hybrid.dipakai.dari;
        hasil.kategoriYakin = hybrid.dipakai.yakin;
        hasil.model = hybrid.status;
        catatanKategori = hybrid.catatan;
      }
    } catch (e) {
      console.warn('StrukParser.tebakKategori: ' + e.message);
    }

    // Simpen tebakan sementara: pas Simpan, dibandingin sama yang beneran disimpen → Log Baca (modules/belajar)
    hasil.bacaId = BelajarService.simpanSementara(user, 'struk', teks, Object.assign({
      jumlah: hasil.jumlah || 0,
      tanggal: hasil.tanggal || '',
      toko: hasil.toko || '',
      tipe: hasil.tipe,
      kategori: hasil.kategori,
      kategoriDari: hasil.kategoriDari,
    }, catatanKategori));
    return hasil;
  },
};
