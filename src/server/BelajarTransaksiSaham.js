const BELAJAR_SAHAM = {
    SUMBER: 'saham',
    LOG_MAKS: 1000, // Log Baca Saham nyimpen maksimal 1000 baris data (+ 1 header); yang paling lama dihapus
};

// [field tebakan screenshot, field yang disimpen di Saham Transaksi]
const PASANGAN_FIELD_SAHAM = [
    ['kode', 'jenisSaham'],
    ['jenis', 'jenis'],
    ['tanggal', 'tanggal'],
    ['lot', 'satuanLot'],
    ['harga', 'hargaPerLembar'],
    ['fee', 'ppn']
];

/** Dipanggil bacaScreenshotSaham: simpen tebakan sementara, balikin bacaId ('' kalau gagal). */
function simpanBacaSahamSementara_(user, teks, tebakan) {
    return simpanBacaSementara_(user, BELAJAR_SAHAM.SUMBER, teks, tebakan);
}

/**
 * Dipanggil saveDataSahamTransaksi setelah data masuk → 1 baris di Log Baca Saham.
 * akhir = yang beneran disimpen. Nggak pernah throw: kalau gagal, penyimpanan tetap sukses.
 */
function catatHasilBacaSaham_(user, bacaId, akhir) {
    let lock = null;
    try {
        const ada = ambilBacaSementara_(user, bacaId, BELAJAR_SAHAM.SUMBER);
        if (!ada) return; // bukan dari screenshot / udah lewat 6 jam
        const baca = ada.baca;

        // Dikunci biar 2 simpan barengan nggak motong baris lama kebanyakan
        const kunci = LockService.getScriptLock();
        kunci.waitLock(5000);
        lock = kunci;

        tulisLogBaca_(CONFIG.SHEETS.LOGBACASAHAM, {
            'waktu': new Date(),
            'user': baca.email,
            'baca id': String(bacaId),
            'teks': teksAman_(baca.teks, BELAJAR_UMUM.TEKS_MAKS),
            'tebakan': JSON.stringify(baca.tebakan),
            'hasil akhir': JSON.stringify(akhir),
            'field salah': fieldSalahSaham_(baca.tebakan || {}, akhir || {}).join(', ')
        }, BELAJAR_SAHAM.LOG_MAKS);
        CacheService.getScriptCache().remove(ada.kunci); // 1 hasil baca = 1 catatan
    } catch (e) {
        console.warn('catatHasilBacaSaham_: ' + e.message);
    } finally {
        if (lock) lock.releaseLock();
    }
}

/** Field screenshot saham yang tebakannya beda sama yang disimpen. */
function fieldSalahSaham_(t, a) {
    return fieldBeda_(PASANGAN_FIELD_SAHAM, t, a);
}

/**
 * Ringkasan dari sheet Log Baca Saham per user: berapa screenshot yang udah dicatat,
 * dan seberapa sering tiap field (kode, jenis, tanggal, lot, harga, fee) kebaca bener.
 * Jalanin dari editor Apps Script → lihat "Log eksekusi".
 */
function laporanBelajarSaham() {
    hanyaPemilik_();
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.LOGBACASAHAM.name);
    if (!sh || sh.getLastRow() < 2) {
        return console.log('Log Baca Saham masih kosong. Upload screenshot di Tambah record terus Simpan dulu.');
    }
    const per = ringkasLog_(sh.getDataRange().getValues());
    Object.keys(per).forEach((email) => console.log(email + ' | saham: ' + teksRingkasLog_(per[email])));
}
