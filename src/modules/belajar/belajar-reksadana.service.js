/**
 * belajar-reksadana.service.js — catatan belajar buat baca screenshot reksadana (halaman Reksadana).
 *
 * Aturan baca screenshot-nya ada di parser modulnya. File ini:
 *  - nyimpen tebakan hasil baca screenshot sementara (cache, 6 jam) + dapet "bacaId"
 *  - pas lu klik Simpan di modal Tambah record, ngebandingin tebakan vs yang beneran disimpen, terus nyatet ke
 *    sheet log: teks OCR (data pribadi disamarin), tebakan, hasil akhir, field mana yang salah.
 *    Maksimal LOG_MAKS (1000) baris data, yang paling lama dihapus. Sheet belum ada → dibikin otomatis.
 *  - laporan(): akurasi per field (jalanin laporanBelajarReksadana() dari editor).
 *
 * Belum ada model yang belajar dari catatan ini. Kalau di laporan ada field yang sering salah,
 * catatan ini jadi bahan buat benerin aturan baca screenshot-nya.
 */

const BELAJAR_REKSADANA = {
  SUMBER: 'reksadana',
  LOG_MAKS: 1000, // Log Baca Reksadana nyimpen maksimal 1000 baris data (+ 1 header); yang paling lama dihapus
};

// [field tebakan screenshot, field yang disimpen] — namanya sama
const PASANGAN_FIELD_REKSADANA = [
  ['jenisTransaksi', 'jenisTransaksi'],
  ['produkReksadana', 'produkReksadana'],
  ['tanggal', 'tanggal'],
  ['jumlahUang', 'jumlahUang'],
  ['nav', 'nav'],
  ['jumlahUnit', 'jumlahUnit']
];

const BelajarReksadanaService = {
  /** Dipanggil bacaScreenshotReksadana: simpen tebakan sementara, balikin bacaId ('' kalau gagal). */
  simpanSementara(user, teks, tebakan) {
    return BelajarService.simpanSementara(user, BELAJAR_REKSADANA.SUMBER, teks, tebakan);
  },

  /**
   * Dipanggil saveDataReksadanaTransaksi setelah data masuk (di luar lock simpan) → 1 baris di Log Baca Reksadana.
   * akhir = yang beneran disimpen. Nggak pernah throw: kalau gagal, penyimpanan tetap sukses.
   */
  catatHasilBaca(user, bacaId, akhir) {
    let lock = null;
    try {
      const ada = BelajarService.ambilSementara(user, bacaId, BELAJAR_REKSADANA.SUMBER);
      if (!ada) return; // bukan dari screenshot / udah lewat 6 jam
      const baca = ada.baca;

      // Dikunci biar 2 simpan barengan nggak motong baris lama kebanyakan
      const kunci = LockService.getScriptLock();
      kunci.waitLock(5000);
      lock = kunci;

      BelajarRepository.tulisLog(CONFIG.SHEETS.LOGBACAREKSADANA, {
        'waktu': new Date(),
        'user': baca.email,
        'baca id': String(bacaId),
        'teks': Util.teksAman(baca.teks, BELAJAR_UMUM.TEKS_MAKS),
        'tebakan': JSON.stringify(baca.tebakan),
        'hasil akhir': JSON.stringify(akhir),
        'field salah': BelajarReksadanaService.fieldSalah(baca.tebakan || {}, akhir || {}).join(', ')
      }, BELAJAR_REKSADANA.LOG_MAKS);
      BelajarRepository.hapusSementara(ada.kunci); // 1 hasil baca = 1 catatan
    } catch (e) {
      console.warn('BelajarReksadanaService.catatHasilBaca: ' + e.message);
    } finally {
      if (lock) lock.releaseLock();
    }
  },

  /** Field screenshot reksadana yang tebakannya beda sama yang disimpen. */
  fieldSalah(t, a) {
    return BelajarService.fieldBeda(PASANGAN_FIELD_REKSADANA, t, a);
  },

  /** Ringkasan per user: berapa screenshot yang dicatat & seberapa sering tiap field kebaca bener. */
  laporan() {
    const rows = BelajarRepository.semuaBarisLog(CONFIG.SHEETS.LOGBACAREKSADANA);
    if (!rows) return ['Log Baca Reksadana masih kosong. Upload screenshot di Tambah record terus Simpan dulu.'];
    const per = BelajarService.ringkasLog(rows);
    return Object.keys(per).map((email) => email + ' | reksadana: ' + BelajarService.teksRingkasLog(per[email]));
  },
};
