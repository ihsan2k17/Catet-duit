/**
 * BelajarTransaksiReksadana.js — catatan belajar buat baca screenshot reksadana.
 * Polanya sama persis kayak BelajarTransaksiSaham.js.
 *
 * Aturan baca screenshot tetap di ReksadanaTransaksi.js (bacaTeksScreenshotReksadana_). File ini:
 *  - nyimpen tebakan hasil baca screenshot sementara (cache, 6 jam) + dapet "bacaId"
 *  - pas lu klik Simpan di modal Tambah record, ngebandingin tebakan vs yang beneran disimpen,
 *    terus nyatet ke sheet "Log Baca Reksadana": teks OCR (data pribadi disamarin), tebakan, hasil akhir,
 *    field mana yang salah. Maksimal LOG_MAKS (1000) baris data: tiap nambah baris baru dan kelebihan,
 *    baris paling atas (paling lama) dihapus, sisanya naik. Sheet belum ada → dibikin otomatis.
 *  - laporanBelajarReksadana(): akurasi per field, jalanin dari editor Apps Script → lihat "Log eksekusi".
 *
 * Belum ada model yang belajar dari catatan ini. Kalau di laporan ada field yang sering salah,
 * catatan ini jadi bahan buat benerin aturan baca screenshot-nya.
 *
 * Fungsi umum (simpanBacaSementara_, ambilBacaSementara_, tulisLogBaca_, fieldBeda_, ringkasLog_,
 * teksRingkasLog_, BELAJAR_UMUM) ada di BelajarUmum.js.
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

/** Dipanggil bacaScreenshotReksadana: simpen tebakan sementara, balikin bacaId ('' kalau gagal). */
function simpanBacaReksadanaSementara_(user, teks, tebakan) {
    return simpanBacaSementara_(user, BELAJAR_REKSADANA.SUMBER, teks, tebakan);
}

/**
 * Dipanggil saveDataReksadanaTransaksi setelah data masuk (di luar lock simpan) → 1 baris di Log Baca Reksadana.
 * akhir = yang beneran disimpen. Nggak pernah throw: kalau gagal, penyimpanan tetap sukses.
 */
function catatHasilBacaReksadana_(user, bacaId, akhir) {
    let lock = null;
    try {
        const ada = ambilBacaSementara_(user, bacaId, BELAJAR_REKSADANA.SUMBER);
        if (!ada) return; // bukan dari screenshot / udah lewat 6 jam
        const baca = ada.baca;

        // Dikunci biar 2 simpan barengan nggak motong baris lama kebanyakan
        const kunci = LockService.getScriptLock();
        kunci.waitLock(5000);
        lock = kunci;

        tulisLogBaca_(CONFIG.SHEETS.LOGBACAREKSADANA, {
            'waktu': new Date(),
            'user': baca.email,
            'baca id': String(bacaId),
            'teks': teksAman_(baca.teks, BELAJAR_UMUM.TEKS_MAKS),
            'tebakan': JSON.stringify(baca.tebakan),
            'hasil akhir': JSON.stringify(akhir),
            'field salah': fieldSalahReksadana_(baca.tebakan || {}, akhir || {}).join(', ')
        }, BELAJAR_REKSADANA.LOG_MAKS);
        CacheService.getScriptCache().remove(ada.kunci); // 1 hasil baca = 1 catatan
    } catch (e) {
        console.warn('catatHasilBacaReksadana_: ' + e.message);
    } finally {
        if (lock) lock.releaseLock();
    }
}

/** Field screenshot reksadana yang tebakannya beda sama yang disimpen. */
function fieldSalahReksadana_(t, a) {
    return fieldBeda_(PASANGAN_FIELD_REKSADANA, t, a);
}

/**
 * Ringkasan dari sheet Log Baca Reksadana per user: berapa screenshot yang udah dicatat,
 * dan seberapa sering tiap field (jenis, produk, tanggal, uang, NAV, unit) kebaca bener.
 * Jalanin dari editor Apps Script → lihat "Log eksekusi".
 */
function laporanBelajarReksadana() {
    hanyaPemilik_();
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.LOGBACAREKSADANA.name);
    if (!sh || sh.getLastRow() < 2) {
        return console.log('Log Baca Reksadana masih kosong. Upload screenshot di Tambah record terus Simpan dulu.');
    }
    const per = ringkasLog_(sh.getDataRange().getValues());
    Object.keys(per).forEach((email) => console.log(email + ' | reksadana: ' + teksRingkasLog_(per[email])));
}
