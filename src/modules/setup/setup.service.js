/**
 * setup.service.js — jalanin setup spreadsheet (dari editor: setupSpreadsheet(), dari web: halaman Setup).
 */
const SetupService = {
  /**
   * Isi setup yang sebenarnya. Balikin catatan apa aja yang berubah (bentuknya sama kayak
   * SetupRepository.rencana, plus idDiisi & url).
   */
  jalankan() {
    return Util.denganKunci(30000, () => { // biar nggak barengan sama yang lagi nyimpen data
      const ss = SetupRepository.spreadsheet();
      const hasil = SetupRepository.rencana(ss); // dicatat dulu sebelum ada yang ditulis
      SetupRepository.isi(ss);
      hasil.idDiisi = SetupRepository.isiIdKosong(ss);
      hasil.url = SetupRepository.infoFile(ss).url;
      return hasil;
    });
  },

  /** Kondisi spreadsheet sekarang + apa yang bakal berubah kalau setup dijalanin (nggak nulis apa-apa). */
  cek() {
    const ss = SetupRepository.spreadsheet();
    const rencana = SetupRepository.rencana(ss);
    const info = SetupRepository.infoFile(ss);
    rencana.url = info.url;
    rencana.namaFile = info.namaFile;
    return rencana;
  },

  /** Hasil setup → baris-baris teks buat log (editor) / ringkasan (halaman Setup). */
  teksHasil(hasil) {
    const baris = [];
    const baru = hasil.sheets.filter((s) => s.baru).map((s) => s.nama);
    if (baru.length) baris.push('Sheet baru: ' + baru.join(', '));
    hasil.sheets.filter((s) => !s.baru && s.kolomTambah.length).forEach((s) => {
      baris.push('Kolom ditambah di ' + s.nama + ': ' + s.kolomTambah.join(', '));
    });
    hasil.sheets.forEach((s) => {
      s.kolomTimpa.forEach((k) => baris.push('Header ' + s.nama + ' kolom ' + k.kolom + ' ditimpa: "' + k.lama + '" → "' + k.baru + '"'));
    });
    if (hasil.menuBaru.length) baris.push('Menu ditambah: ' + hasil.menuBaru.join(', '));
    if (hasil.settingBaru.length) baris.push('Setting ditambah: ' + hasil.settingBaru.join(', '));
    if (hasil.kategoriAwal) baris.push('Kategori awal diisi (' + CONFIG.KATEGORI_AWAL.length + ' kategori)');
    if (hasil.idDiisi) baris.push('ID transaksi yang kosong diisi: ' + hasil.idDiisi + ' baris');
    if (!baris.length) baris.push('Semua udah sesuai, nggak ada yang berubah (format & dropdown tetap dirapihin ulang).');
    return baris;
  },
};
