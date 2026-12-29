const KEY_REKSADANA_TRANSAKSI = 'reksadanatransaksi';
const BATAS_UPLOAD_REKSADANA = 500; // maksimal baris sekali upload file
// Kolom file Excel upload (= kolom template di halaman). Portfolio = portfolio yang lagi dipilih.
// Tahun, keuntungan, user diisi otomatis. jumlah unit boleh kosong (= jumlah uang ÷ nav).
const KOLOM_UPLOAD_REKSADANA = ['tanggal', 'jenis transaksi', 'jenis reksadana', 'produk reksadana', 'jumlah uang', 'nav', 'jumlah unit'];

function sheetReksadanaTransaksi_() {
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.REKSADANATRANSAKSI.name);
    if(!sh) throw new Error('Sheet ReksadanaTransaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    // Kolom yang wajib ada = headers di Setup.js (CONFIG.SHEETS.REKSADANATRANSAKSI)
    CONFIG.SHEETS.REKSADANATRANSAKSI.headers.forEach((k) => {
        if (h.indexOf(k) < 0) {
        throw new Error('Kolom "' + k + '" belum ada di sheet ReksadanaTransaksi. Jalankan setupSpreadsheet() dulu dari editor.');
        }
    })
    return {sh, h, rows};
}

/* =====================================================================
 * Di bawah ini lanjutan halaman Reksadana Transaksi.
 *
 * Alur halaman:
 *  1. Buka halaman → pilih portfolio dulu (sheet Master Portfolio, tiap user punya sendiri).
 *     Belum punya portfolio → bikin dulu.
 *  2. Portfolio dipilih → kelihatan isi portfolio (unit per produk) + riwayat transaksinya.
 *  3. Tambah record (bisa diisi dari screenshot) / upload Excel → semua masuk ke portfolio yang lagi dipilih.
 *     Hasil baca screenshot dicatat ke Log Baca Reksadana (BelajarTransaksiReksadana.js).
 *
 * Aturan hitungan (per user + portfolio + produk, urut dari tanggal paling lama):
 *  - Jenis yang arah-nya "Masuk" (mis. Pembelian) → unit nambah, modal nambah sebesar jumlah uang.
 *  - Jenis yang arah-nya "Keluar" (mis. Penjualan) → keuntungan = uang jual − (unit dijual × modal rata-rata per unit),
 *    terus unit & modal berkurang. Unit yang dijual nggak boleh lebih dari unit yang dipunya di tanggal itu.
 *  - Kolom keuntungan dihitung ulang tiap ada transaksi baru di produk itu
 *    (jadi transaksi yang tanggalnya mundur ke belakang tetap bener hitungannya).
 * ===================================================================== */

const DESIMAL_REKSADANA = 4; // nav & jumlah unit disimpen 4 angka di belakang koma
const SISA_UNIT_NOL = 0.00005; // sisa unit sekecil ini dianggap 0 (sisa pembulatan)

/* ---------------------------- Portfolio ---------------------------- */

/** Daftar portfolio milik user yang login + jumlah transaksinya. */
function getPortfolioReksadana(token) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    const daftar = portfolioMilik_(username);

    // Hitung jumlah transaksi per portfolio
    const jumlah = {};
    const trx = sheetReksadanaTransaksi_();
    const kol = (nama) => trx.h.indexOf(nama);
    for (let r = 1; r < trx.rows.length; r++) {
        const baris = trx.rows[r];
        if (String(baris[kol('user')]).trim().toLowerCase() !== username) continue;
        const nama = String(baris[kol('portfolio')]).trim();
        jumlah[nama] = (jumlah[nama] || 0) + 1;
    }

    return daftar.map((p) => ({
        portfolioId: p.portfolioId,
        portfolio: p.portfolio,
        keterangan: p.keterangan,
        jumlahTransaksi: jumlah[p.portfolio] || 0
    }));
}

/**
 * Tambah portfolio baru, atau ubah (kalau data.portfolioId diisi).
 * data: { portfolioId?, portfolio, keterangan? }
 * Ganti nama → transaksi lama di portfolio itu ikut pindah ke nama baru.
 */
function simpanPortfolioReksadana(token, data) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    data = data || {};

    const nama = String(data.portfolio || '').trim().replace(/\s+/g, ' ');
    if (!nama) return { ok: false, pesan: 'Nama portfolio wajib diisi.' };
    if (nama.length > 60) return { ok: false, pesan: 'Nama portfolio maksimal 60 huruf.' };
    if (/^[=+\-@]/.test(nama)) return { ok: false, pesan: 'Nama portfolio nggak boleh diawali tanda = + - @.' };
    const keterangan = teksAman_(data.keterangan, 200);
    const id = String(data.portfolioId || '').trim();

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const daftar = portfolioMilik_(username);
        const kembar = daftar.find((p) => p.portfolio.toLowerCase() === nama.toLowerCase() && p.portfolioId !== id);
        if (kembar) return { ok: false, pesan: 'Portfolio "' + kembar.portfolio + '" udah ada.' };

        const pf = sheetPortfolio_();
        const kol = (k) => pf.h.indexOf(k);

        // Portfolio baru
        if (!id) {
            const baru = { 'portfolio id': idBaru_(), 'portfolio': nama, 'keterangan': keterangan, 'user': username };
            pf.sh.appendRow(barisDariIsi_(pf.h, baru));
            return {
                ok: true,
                pesan: 'Portfolio "' + nama + '" dibikin.',
                portfolio: { portfolioId: baru['portfolio id'], portfolio: nama, keterangan: keterangan, jumlahTransaksi: 0 }
            };
        }

        // Ubah portfolio yang udah ada
        const lama = daftar.find((p) => p.portfolioId === id);
        if (!lama) return { ok: false, pesan: 'Portfolio nggak ketemu, mungkin udah dihapus.' };
        pf.sh.getRange(lama.baris, kol('portfolio') + 1).setValue(nama);
        pf.sh.getRange(lama.baris, kol('keterangan') + 1).setValue(keterangan);

        let pindah = 0;
        if (lama.portfolio !== nama) pindah = gantiNamaPortfolioDiTransaksi_(username, lama.portfolio, nama);
        return {
            ok: true,
            pesan: 'Portfolio "' + nama + '" disimpan.' + (pindah ? ' ' + pindah + ' transaksi ikut pindah ke nama baru.' : ''),
            portfolio: { portfolioId: id, portfolio: nama, keterangan: keterangan }
        };
    } finally {
        lock.releaseLock();
    }
}

/** Hapus portfolio. Cuma bisa kalau portfolio itu belum punya transaksi. */
function hapusPortfolioReksadana(token, portfolioId) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    const id = String(portfolioId || '').trim();

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const pf = portfolioMilik_(username).find((p) => p.portfolioId === id);
        if (!pf) return { ok: false, pesan: 'Portfolio nggak ketemu, mungkin udah dihapus.' };

        const trx = sheetReksadanaTransaksi_();
        const kol = (nama) => trx.h.indexOf(nama);
        let jumlah = 0;
        for (let r = 1; r < trx.rows.length; r++) {
            const baris = trx.rows[r];
            if (String(baris[kol('user')]).trim().toLowerCase() === username && String(baris[kol('portfolio')]).trim() === pf.portfolio) jumlah++;
        }
        if (jumlah) {
            return {
                ok: false,
                pesan: 'Portfolio "' + pf.portfolio + '" masih punya ' + jumlah + ' transaksi, jadi nggak bisa dihapus. ' +
                    'Kalau cuma mau ganti nama, pakai tombol Ubah.'
            };
        }
        sheetPortfolio_().sh.deleteRow(pf.baris);
        return { ok: true, pesan: 'Portfolio "' + pf.portfolio + '" dihapus.' };
    } finally {
        lock.releaseLock();
    }
}

/* ------------------------------ Master ------------------------------ */

/**
 * Semua data master buat halaman: jenis transaksi (yang punya arah), jenis reksadana, produk.
 * Kalau ada sheet yang gagal kebaca, alasannya masuk ke galat (halaman tetap jalan).
 */
function getMasterReksadana(token) {
    wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    return masterReksadana_(false);
}

/* ---------------------------- Transaksi ---------------------------- */

/**
 * Isi 1 portfolio: riwayat transaksi (terbaru di atas) + ringkasan per produk.
 * Balikin { portfolio, daftar: [...], ringkasan: [...] }
 */
function getDataReksadanaTransaksi(token, portfolioId) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    const pf = cariPortfolio_(username, portfolioId);
    const master = masterReksadana_(false);
    const trx = sheetReksadanaTransaksi_();
    const kol = (nama) => trx.h.indexOf(nama);

    // Semua transaksi portfolio ini, dikelompokin per produk
    const daftar = [];
    const perProduk = {};
    for (let r = 1; r < trx.rows.length; r++) {
        const t = itemReksadana_(trx.rows[r], kol, r + 1, master);
        if (!t || t.user !== username || t.portfolio !== pf.portfolio) continue;
        daftar.push(t);
        if (!t.arah) continue; // jenis tanpa arah (mis. Dividen) nggak ngubah unit & modal
        if (!perProduk[t.produkReksadana]) perProduk[t.produkReksadana] = [];
        perProduk[t.produkReksadana].push(t);
    }

    const ringkasan = Object.keys(perProduk).sort().map((produk) => {
        const list = perProduk[produk];
        const hitung = hitungProdukReksadana_(list);
        return {
            produkReksadana: produk,
            jenisReksadana: list[list.length - 1].jenisReksadana,
            unit: bulatkan_(hitung.unit, DESIMAL_REKSADANA),
            modal: Math.round(hitung.modal),
            keuntungan: hitung.keuntunganTotal,
            jumlahTransaksi: list.length
        };
    });

    daftar.sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : b.baris - a.baris));
    return {
        portfolio: { portfolioId: pf.portfolioId, portfolio: pf.portfolio, keterangan: pf.keterangan },
        daftar: daftar.map((t) => ({
            tanggal: t.tanggal,
            tahun: Number(t.tanggal.slice(0, 4)),
            jenisTransaksi: t.jenisTransaksi,
            arah: t.arah,
            jenisReksadana: t.jenisReksadana,
            produkReksadana: t.produkReksadana,
            jumlahUang: t.uang,
            nav: t.nav,
            jumlahUnit: t.unit,
            keuntungan: t.arah === 'Keluar' ? t.keuntungan : null
        })),
        ringkasan: ringkasan
    };
}

/**
 * Simpan 1 transaksi reksadana (dari modal "Tambah record").
 * data: { portfolioId, tanggal: 'yyyy-MM-dd', jenisTransaksi, jenisReksadana?, produkReksadana, jumlahUang, nav, jumlahUnit? }
 */
function saveDataReksadanaTransaksi(token, data) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    data = data || {};

    let hasilSimpan;
    let akhir;
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const pf = cariPortfolio_(username, data.portfolioId);
        const master = masterReksadana_(true);
        const hasil = validasiReksadanaTransaksi_(data, master, pf.portfolio, username);
        const isi = hasil.isi;
        const trx = sheetReksadanaTransaksi_();
        const kol = (nama) => trx.h.indexOf(nama);
        const barisBaru = trx.rows.length + 1; // baris di sheet setelah appendRow

        // Semua transaksi produk ini di portfolio ini + yang baru, terus dihitung ulang
        const list = transaksiProdukReksadana_(trx.rows, kol, master, username, pf.portfolio, isi['produk reksadana']);
        const baru = itemDariIsi_(isi, hasil.arah, barisBaru);
        list.push(baru);
        const hitung = hitungProdukReksadana_(list);
        if (hitung.kurang) throw new Error(pesanUnitKurang_(isi['produk reksadana'], hitung.kurang));

        isi['keuntungan'] = hitung.keuntungan[list.length - 1];
        trx.sh.appendRow(barisDariIsi_(trx.h, isi));
        tulisKeuntunganReksadana_(trx.sh, kol, list.slice(0, -1), hitung.keuntungan);

        let pesan = 'Transaksi reksadana tersimpan.';
        if (hasil.arah === 'Keluar') {
            const k = isi['keuntungan'];
            pesan += ' ' + (k >= 0 ? 'Untung ' : 'Rugi ') + rupiahReksadana_(Math.abs(k)) + '.';
        }
        hasilSimpan = { ok: true, pesan: pesan, keuntungan: hasil.arah === 'Keluar' ? isi['keuntungan'] : null };
        akhir = {
            jenisTransaksi: isi['jenis transaksi'],
            produkReksadana: isi['produk reksadana'],
            tanggal: Utilities.formatDate(isi['tanggal'], CONFIG.TIMEZONE, 'yyyy-MM-dd'),
            jumlahUang: isi['jumlah uang'],
            nav: isi['nav'],
            jumlahUnit: isi['jumlah unit']
        };
    } finally {
        lock.releaseLock();
    }
    // Diisi dari screenshot (ada bacaId)? Catat tebakan vs yang disimpen ke Log Baca Reksadana (BelajarTransaksiReksadana.js)
    if (data.bacaId) catatHasilBacaReksadana_(user, data.bacaId, akhir);
    return hasilSimpan;
}

/**
 * Upload banyak transaksi dari file Excel (template dari halaman) ke portfolio yang dipilih.
 * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
 * Alurnya sama kayak upload saham: file disimpen sementara di Drive, dibaca, langsung dihapus,
 * tiap baris dicek, yang bener disimpen sekaligus, yang salah dilewatin. Balikin hasil per baris.
 */
function uploadReksadanaTransaksi(token, portfolioId, file) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    const pf = cariPortfolio_(username, portfolioId);
    file = file || {};

    const nama = String(file.nama || '');
    if (!/\.(xlsx|xls)$/i.test(nama)) return { ok: false, pesan: 'File-nya harus Excel (.xlsx), pakai file template ya.' };
    let bytes;
    try {
        bytes = Utilities.base64Decode(String(file.data || ''));
    } catch (e) {
        return { ok: false, pesan: 'File-nya rusak, coba upload ulang.' };
    }
    if (!bytes.length) return { ok: false, pesan: 'File-nya kosong.' };
    if (bytes.length > 5 * 1024 * 1024) return { ok: false, pesan: 'File kegedean (maks 5 MB).' };
    if (typeof Drive === 'undefined') {
        return { ok: false, pesan: 'Upload Excel butuh Drive API. Cek appsscript.json, clasp push, terus kasih izin di editor.' };
    }

    // Baca file (fungsi bacaExcelSementara_ ada di SahamTransaksi.js)
    const tipe = /\.xls$/i.test(nama) ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const excel = bacaExcelSementara_(Utilities.newBlob(bytes, tipe, nama));
    const nilai = excel.nilai;

    // Baris header = baris pertama yang ada isinya
    let awal = -1;
    for (let i = 0; i < nilai.length; i++) {
        if (nilai[i].some((c) => String(c).trim() !== '')) { awal = i; break; }
    }
    if (awal < 0) return { ok: false, pesan: 'File-nya kosong.' };
    const header = nilai[awal].map((c) => String(c).trim().toLowerCase().replace(/\s+/g, ' '));
    const kolom = {};
    KOLOM_UPLOAD_REKSADANA.forEach((k) => (kolom[k] = header.indexOf(k)));
    const opsional = ['jenis reksadana', 'jumlah unit'];
    const hilang = KOLOM_UPLOAD_REKSADANA.filter((k) => opsional.indexOf(k) < 0 && kolom[k] < 0);
    if (hilang.length) {
        return { ok: false, pesan: 'Kolom ' + hilang.map((k) => '"' + k + '"').join(', ') + ' nggak ada di file. Pakai file template ya.' };
    }

    const barisData = [];
    for (let i = awal + 1; i < nilai.length; i++) {
        if (nilai[i].some((c) => String(c).trim() !== '')) barisData.push({ baris: i + 1, sel: nilai[i] }); // nomor baris kayak di Excel
    }
    if (!barisData.length) return { ok: false, pesan: 'Belum ada baris transaksi di bawah header.' };
    if (barisData.length > BATAS_UPLOAD_REKSADANA) {
        return { ok: false, pesan: 'Maksimal ' + BATAS_UPLOAD_REKSADANA + ' baris sekali upload, file ini ada ' + barisData.length + '. Pecah jadi beberapa file ya.' };
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
        const master = masterReksadana_(true);
        const trx = sheetReksadanaTransaksi_();
        const kol = (k) => trx.h.indexOf(k);
        const perProduk = {}; // produk → daftar transaksi (yang udah ada + yang diterima dari file)
        const ambilList = (produk) => {
            if (!perProduk[produk]) perProduk[produk] = transaksiProdukReksadana_(trx.rows, kol, master, username, pf.portfolio, produk);
            return perProduk[produk];
        };

        const hasil = [];
        const diterima = []; // { isi, item }
        let barisBerikut = trx.rows.length + 1;

        barisData.forEach((b) => {
            const ambil = (k) => (kolom[k] < 0 || b.sel[kolom[k]] === undefined ? '' : b.sel[kolom[k]]);
            const tanggal = tanggalDariSel_(ambil('tanggal'), excel.zonaWaktu); // ada di SahamTransaksi.js
            const data = {
                tanggal: tanggal,
                jenisTransaksi: String(ambil('jenis transaksi')).trim(),
                jenisReksadana: String(ambil('jenis reksadana')).trim(),
                produkReksadana: String(ambil('produk reksadana')).trim(),
                jumlahUang: angkaDesimalDariSel_(ambil('jumlah uang')),
                nav: angkaDesimalDariSel_(ambil('nav')),
                jumlahUnit: angkaDesimalDariSel_(ambil('jumlah unit'))
            };
            // Yang ditulis balik ke file hasil: isian yang udah dirapihin, atau teks aslinya kalau nggak kebaca
            const tampil = {
                baris: b.baris,
                tanggal: tanggal || String(ambil('tanggal')).trim(),
                jenisTransaksi: data.jenisTransaksi,
                jenisReksadana: data.jenisReksadana,
                produkReksadana: data.produkReksadana,
                jumlahUang: Number.isFinite(data.jumlahUang) ? data.jumlahUang : String(ambil('jumlah uang')),
                nav: Number.isFinite(data.nav) ? data.nav : String(ambil('nav')),
                jumlahUnit: Number.isFinite(data.jumlahUnit) ? data.jumlahUnit : String(ambil('jumlah unit'))
            };
            try {
                if (!tanggal) throw new Error(String(ambil('tanggal')).trim() ? 'Tanggal "' + String(ambil('tanggal')).trim() + '" nggak kebaca.' : 'Tanggal kosong.');
                const cek = validasiReksadanaTransaksi_(data, master, pf.portfolio, username);
                const list = ambilList(cek.isi['produk reksadana']);
                const item = itemDariIsi_(cek.isi, cek.arah, barisBerikut);
                const hitung = hitungProdukReksadana_(list.concat([item]));
                if (hitung.kurang) throw new Error(pesanUnitKurang_(cek.isi['produk reksadana'], hitung.kurang));

                list.push(item);
                diterima.push({ isi: cek.isi, item: item });
                barisBerikut++;
                tampil.jenisTransaksi = cek.isi['jenis transaksi'];
                tampil.jenisReksadana = cek.isi['jenis reksadana'];
                tampil.produkReksadana = cek.isi['produk reksadana'];
                tampil.jumlahUnit = cek.isi['jumlah unit'];
                hasil.push(Object.assign(tampil, { status: 'Berhasil', keterangan: '' }));
            } catch (e) {
                hasil.push(Object.assign(tampil, { status: 'Gagal', keterangan: e.message }));
            }
        });

        if (diterima.length) {
            // Keuntungan dihitung ulang per produk yang kesentuh (termasuk baris baru dari file)
            Object.keys(perProduk).forEach((produk) => {
                const list = perProduk[produk];
                const hitung = hitungProdukReksadana_(list);
                list.forEach((item, i) => (item.keuntunganBaru = hitung.keuntungan[i]));
            });
            diterima.forEach((d) => (d.isi['keuntungan'] = d.item.keuntunganBaru));
            const rows = diterima.map((d) => barisDariIsi_(trx.h, d.isi));
            trx.sh.getRange(trx.rows.length + 1, 1, rows.length, trx.h.length).setValues(rows); // 1x tulis
            Object.keys(perProduk).forEach((produk) => {
                const lama = perProduk[produk].filter((item) => item.baris <= trx.rows.length);
                tulisKeuntunganReksadana_(trx.sh, kol, lama, lama.map((item) => item.keuntunganBaru));
            });
        }

        const gagal = hasil.length - diterima.length;
        return {
            ok: true,
            berhasil: diterima.length,
            gagal: gagal,
            hasil: hasil,
            pesan: diterima.length + ' transaksi berhasil masuk ke "' + pf.portfolio + '"' + (gagal ? ', ' + gagal + ' gagal.' : '.')
        };
    } finally {
        lock.releaseLock();
    }
}

/* ------------------------- Baca screenshot ------------------------- */

/**
 * Baca screenshot detail pembelian / penjualan dari aplikasi reksadana, buat ngisi form "Tambah record".
 * Nggak nyimpen apa-apa: user tetap ngecek & klik Simpan sendiri.
 * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
 * Gambarnya cuma disimpen sebentar di Drive buat di-OCR (ocrDrive_ di Struk.js), abis itu langsung dihapus.
 */
function bacaScreenshotReksadana(token, portfolioId, file) {
    const user = wajibAkses_(token, KEY_REKSADANA_TRANSAKSI);
    const username = namaUserReksadana_(user);
    const pf = cariPortfolio_(username, portfolioId);
    file = file || {};
    const tipe = String(file.tipe || '').toLowerCase();
    if (['image/jpeg', 'image/png', 'image/webp', 'image/gif'].indexOf(tipe) < 0) {
        return { ok: false, pesan: 'Pakai gambar screenshot (JPG/PNG) ya.' };
    }
    let bytes;
    try {
        bytes = Utilities.base64Decode(String(file.data || ''));
    } catch (e) {
        return { ok: false, pesan: 'Gambarnya rusak, coba upload ulang.' };
    }
    if (!bytes.length) return { ok: false, pesan: 'Gambarnya kosong.' };
    if (bytes.length > 8 * 1024 * 1024) return { ok: false, pesan: 'Gambar kegedean (maks 8 MB).' };
    if (typeof Drive === 'undefined') {
        return { ok: false, pesan: 'Baca screenshot butuh Drive API. Cek appsscript.json, clasp push, terus kasih izin di editor.' };
    }

    const teks = ocrDrive_(Utilities.newBlob(bytes, tipe, 'screenshot'));
    if (!teks.trim()) return { ok: false, pesan: 'Nggak ada tulisan yang kebaca. Pastiin screenshot-nya halaman detail pembelian / penjualan.' };

    const master = masterReksadana_(false);
    const namaPortfolio = portfolioMilik_(username).map((p) => p.portfolio);
    const hasil = bacaTeksScreenshotReksadana_(teks, master, namaPortfolio, pf.portfolio);
    hasil.catatan = master.galat.concat(hasil.catatan);

    // Simpen tebakan sementara: pas Simpan, dibandingin sama yang beneran disimpen → Log Baca Reksadana
    hasil.bacaId = simpanBacaReksadanaSementara_(user, teks, {
        jenisTransaksi: hasil.jenisTransaksi,
        produkReksadana: hasil.produkReksadana || hasil.produkTeks,
        tanggal: hasil.tanggal,
        jumlahUang: hasil.jumlahUang,
        nav: hasil.nav,
        jumlahUnit: hasil.jumlahUnit
    });
    // Master terbaru ikut dikirim, biar dropdown di browser bisa disegerin kalau datanya ketinggalan
    return Object.assign({ ok: true, teks: teks.slice(0, 3000), master: master }, hasil);
}

// Label di screenshot → jenis nilai. Dicari di mana aja dalam baris (OCR suka nambahin ikon di depan).
const RD_SS_LABEL = [
    { jenis: 'uang', re: /\b(jumlah investasi|nilai investasi|nominal investasi|jumlah pembelian|nilai pembelian|nominal pembelian|nilai jual|nilai penjualan|jumlah penjualan|nominal penjualan|dana diterima|jumlah pencairan|total pencairan|jumlah dana|nominal|jumlah(?!\s+unit))\b/i },
    // "NAV Diterima" / "Unit Diterima" itu label tanggal, bukan label angka
    { jenis: 'nav', re: /\b(nav|nab)\b(?!\s+diterima)(\s*(\/|per)\s*unit)?/i },
    { jenis: 'unit', re: /\b(jumlah unit|unit dijual|unit dibeli|total unit)\b|^\W*unit\b(?!\s+diterima)/i },
    { jenis: 'untung', re: /\b(keuntungan terealisasi|keuntungan|imbal hasil|realized gain|profit)\b/i }
];
const RD_SS_KELUAR = /\b(penjualan|nilai jual|dijual|redemption|redeem|pencairan|jual)\b/i;
const RD_SS_MASUK = /\b(pembelian|jumlah investasi|dibeli|subscription|top ?up|beli)\b/i;
const RD_SS_SELESAI = /\b(pembelian|penjualan|transaksi|pencairan)\s+berhasil\b|\b(permintaan\s+)?(jual|beli)\s+berhasil\b|\bselesai\b|\bberhasil dicairkan\b/i;
const RD_SS_TGL_NAV = /\b(nav|nab)\s+diterima\b|\btanggal\s+(nav|nab)\b/i;
const RD_SS_DIBUAT = /\btransaksi dibuat\b|\btanggal (transaksi|order|pembelian|penjualan)\b/i;

/**
 * Baca teks OCR screenshot reksadana. Dipisah dari bacaScreenshotReksadana biar gampang dites.
 * master = masterReksadana_(), namaPortfolio = portfolio milik user, portfolioDipilih = yang lagi dibuka.
 * Balikin { jenisTransaksi, arah, jenisReksadana, produkReksadana, produkTeks, produkDiMaster,
 *           jumlahUang, nav, jumlahUnit, tanggal, keuntunganAplikasi, cocok, catatan: [] }
 */
function bacaTeksScreenshotReksadana_(teks, master, namaPortfolio, portfolioDipilih) {
    const baris = String(teks).split(/\r?\n/)
        .map((s) => s.replace(/\b[Oo](\d)(?=\s+[A-Za-z]{3,}\s+\d{4})/g, '0$1').replace(/\s+/g, ' ').trim()) // "O1 Okt 2026" → "01 Okt 2026"
        .filter(Boolean);
    const gaya = gayaAngkaScreenshotRd_(teks);
    const catatan = [];
    const hasil = {
        jenisTransaksi: '', arah: '', jenisReksadana: '', produkReksadana: '', produkTeks: '', produkDiMaster: false,
        jumlahUang: 0, nav: 0, jumlahUnit: 0, tanggal: '', keuntunganAplikasi: null, cocok: false, navDihitung: false, catatan: catatan
    };

    // --- Angka (uang, NAV, unit, keuntungan) ---
    const nilai = nilaiScreenshotRd_(baris, gaya);
    if (nilai.uang > 0) hasil.jumlahUang = Math.round(nilai.uang);
    if (nilai.nav > 0) hasil.nav = bulatkan_(nilai.nav, DESIMAL_REKSADANA);
    if (nilai.unit > 0) hasil.jumlahUnit = bulatkan_(nilai.unit, DESIMAL_REKSADANA);
    if (nilai.untung !== undefined) hasil.keuntunganAplikasi = Math.round(nilai.untung);

    // Cek silang: unit × NAV harusnya ≈ jumlah uang (beda dikit wajar, ada biaya / pembulatan)
    const u = hasil.jumlahUang, n = hasil.nav, j = hasil.jumlahUnit;
    if (u && n && j) {
        hasil.cocok = cocokUnitNavRd_(u, n, j);
        if (!hasil.cocok) catatan.push('Jumlah uang, NAV, sama unit-nya nggak nyambung (unit × NAV ≠ uang). Cek lagi angkanya.');
    } else if (u && n && !j) {
        hasil.jumlahUnit = bulatkan_(u / n, DESIMAL_REKSADANA); // unit nggak kebaca → dihitung
    } else if (!u && n && j) {
        hasil.jumlahUang = Math.round(j * n); // uang nggak kebaca → dihitung
    } else if (u && j && !n) {
        // NAV nggak ada di screenshot (ada aplikasi yang cuma nampilin jumlah & unit) → dihitung
        hasil.nav = bulatkan_(u / j, DESIMAL_REKSADANA);
        hasil.navDihitung = true;
        if (hasil.nav < 100 || hasil.nav > 100000) {
            catatan.push('NAV hasil hitungan (jumlah ÷ unit) kelihatan aneh: ' + hasil.nav.toLocaleString('id-ID') + '. Cek lagi jumlah unit-nya.');
        }
    }

    // --- Jenis transaksi: dari judul ("Detail Penjualan") dulu, kalau nggak ada dari kata-kata lain ---
    let arah = '';
    const judul = baris.slice(0, 8).join(' ');
    if (RD_SS_KELUAR.test(judul) && !RD_SS_MASUK.test(judul)) arah = 'Keluar';
    else if (RD_SS_MASUK.test(judul) && !RD_SS_KELUAR.test(judul)) arah = 'Masuk';
    else {
        const keluar = baris.filter((s) => RD_SS_KELUAR.test(s)).length;
        const masuk = baris.filter((s) => RD_SS_MASUK.test(s)).length;
        if (keluar !== masuk) arah = keluar > masuk ? 'Keluar' : 'Masuk';
    }
    if (arah) {
        const cocokNama = arah === 'Keluar' ? /jual|redemp|pencairan/i : /beli|subscri/i;
        const pilihan = master.jenisTransaksi.filter((x) => x.arah === arah);
        const jenis = pilihan.find((x) => cocokNama.test(x.jenis)) || pilihan[0];
        hasil.arah = arah;
        if (jenis) hasil.jenisTransaksi = jenis.jenis;
        else catatan.push('Belum ada jenis transaksi dengan arah ' + arah + ' di Data Master.');
    }

    // --- Produk: cocokin ke Master Product Reksadana ---
    // Label "Jual" / "Beli" di ujung baris (pojok kanan) dibuang dulu biar nggak nyelip di tengah nama produk
    const rapih = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const tanpaLabel = baris.map((x) => x.replace(/\s+(jual|beli|buy|sell)$/i, ''));
    const teksRapih = ' ' + tanpaLabel.map(rapih).join(' ') + ' ';
    let produk = null;
    master.produk.forEach((p) => {
        const nama = rapih(p.produkReksadana);
        if (nama && teksRapih.indexOf(' ' + nama + ' ') >= 0 && (!produk || nama.length > rapih(produk.produkReksadana).length)) produk = p;
    });

    // Nama produk di teks: di sebelah baris jenis reksadana (Bibit: di atasnya, aplikasi lain: di bawahnya)
    const namaJenis = master.jenisReksadana.map((x) => x.jenisReksadana)
        .concat(['Pasar Uang', 'Obligasi', 'Saham', 'Campuran', 'Indeks', 'Syariah', 'Pendapatan Tetap']);
    const barisJenis = (x) => namaJenis.some((j) => rapih(x).replace(/^[a-z]{1,2} /, '') === rapih(j));
    const buangIkon = (x) => x.replace(/^[^A-Za-z0-9]*([A-Za-z]{1,2}\s+)?(?=[A-Z])/, '').trim();
    const judulAtauLabel = (x) => !x || /detail|transaksi reksa|^\W*</i.test(x) || labelScreenshotRd_(x) || tanggalDiBarisScreenshot_(x).length > 0;
    const sambungan = (x) => x && /^[A-Z][A-Za-z&().'\- ]{1,40}$/.test(x) && !barisJenis(x) && !judulAtauLabel(x) &&
        !/diterima|estimasi|rekening|keterangan|status/i.test(x);
    const iJenis = baris.findIndex(barisJenis);
    if (iJenis >= 0) {
        if (iJenis > 0 && !judulAtauLabel(tanpaLabel[iJenis - 1])) {
            hasil.produkTeks = buangIkon(tanpaLabel[iJenis - 1]);
        } else if (iJenis + 1 < baris.length && !judulAtauLabel(tanpaLabel[iJenis + 1])) {
            hasil.produkTeks = buangIkon(tanpaLabel[iJenis + 1]);
            if (sambungan(tanpaLabel[iJenis + 2])) hasil.produkTeks += ' ' + tanpaLabel[iJenis + 2].trim(); // nama kepotong 2 baris
        }
    }
    if (!produk && hasil.produkTeks) {
        // Cocokin per kata ("reksa", "dana", "rd" nggak dihitung, soalnya ada di hampir semua nama)
        const umum = ['reksa', 'dana', 'rd'];
        const kata = rapih(hasil.produkTeks).split(' ').filter((k) => k && umum.indexOf(k) < 0);
        let terbaik = 0;
        master.produk.forEach((p) => {
            const kp = rapih(p.produkReksadana).split(' ').filter((k) => k && umum.indexOf(k) < 0);
            const sama = kp.filter((k) => kata.indexOf(k) >= 0).length;
            const skor = sama / Math.max(kp.length, kata.length, 1);
            if (skor >= 0.6 && skor > terbaik) { terbaik = skor; produk = p; }
        });
    }
    if (produk) {
        hasil.produkReksadana = produk.produkReksadana;
        hasil.jenisReksadana = produk.jenisReksadana;
        hasil.produkDiMaster = true;
        if (!hasil.produkTeks) hasil.produkTeks = produk.produkReksadana;
    } else {
        if (iJenis >= 0) {
            const jenisDiTeks = master.jenisReksadana.find((x) => rapih(baris[iJenis]).replace(/^[a-z]{1,2} /, '') === rapih(x.jenisReksadana));
            if (jenisDiTeks) hasil.jenisReksadana = jenisDiTeks.jenisReksadana;
        }
        if (hasil.produkTeks) {
            catatan.push('Produk "' + hasil.produkTeks + '" belum ada di Data Master. Tambahin dulu di menu Data Master (tab Produk Reksadana), terus upload ulang screenshot-nya.');
        }
    }

    // --- Tanggal. Urutan: tanggal NAV → "... Berhasil" → "Transaksi Dibuat" → tanggal terakhir yang ada.
    //     Tanggal "Estimasi" (perkiraan duit masuk) nggak pernah dipakai.
    hasil.tanggal = tanggalDekatLabelRd_(baris, RD_SS_TGL_NAV) || tanggalDekatLabelRd_(baris, RD_SS_SELESAI) ||
        tanggalDekatLabelRd_(baris, RD_SS_DIBUAT);
    if (!hasil.tanggal) {
        const semua = [];
        baris.forEach((s, i) => {
            if (/estimasi/i.test(s)) return;
            const sebelum = baris[i - 1] || '';
            if (/estimasi/i.test(sebelum) && !tanggalDiBarisScreenshot_(sebelum).length) return; // label estimasi di baris atasnya
            tanggalDiBarisScreenshot_(s).forEach((t) => semua.push(t));
        });
        if (semua.length) hasil.tanggal = semua.sort().pop();
    }
    if (!hasil.tanggal) catatan.push('Tanggal nggak ada di screenshot, jadi masih tanggal hari ini. Cek lagi ya.');

    // --- Portfolio di screenshot beda sama yang lagi dibuka? ---
    const lain = (namaPortfolio || []).filter((p) => p !== portfolioDipilih && teksRapih.indexOf(' ' + rapih(p) + ' ') >= 0);
    if (lain.length && teksRapih.indexOf(' ' + rapih(portfolioDipilih) + ' ') < 0) {
        catatan.push('Di screenshot kayaknya portfolio-nya "' + lain[0] + '", sekarang lu lagi buka "' + portfolioDipilih + '".');
    }
    return hasil;
}

/**
 * Ambil uang, NAV, unit, keuntungan dari baris-baris OCR. Bentuk teks OCR bisa macem-macem:
 *   - satu baris:      "NAV Rp5,339.5638"
 *   - selang-seling:   "NAV" / "Rp5,339.5638" / "Jumlah Unit" / "936.4061"
 *   - kolom kepisah:   "Jumlah Investasi" / "NAV" / "Jumlah Unit" / "Rp5,000,000" / "Rp5,339.5638" / "936.4061"
 * Caranya: label yang belum dapet nilai masuk antrean, baris angka berikutnya ngisi antrean itu berurutan.
 * Abis itu dicek silang: kalau unit × NAV ≠ uang, semua angka di teks dicoba dikombinasiin sampai ketemu yang cocok.
 * Unit × NAV = NAV × unit, jadi buat bedain keduanya dipakai cirinya: uang & NAV pakai "Rp", unit nggak (kadang ada kata "Unit").
 */
function nilaiScreenshotRd_(baris, gaya) {
    const nilai = {};
    const antre = [];
    const kandidat = []; // semua angka di baris-baris angka (buat cek silang): { n, rp, kataUnit }
    const ciri = (teks, n) => ({ n: n, rp: /rp\.?\s*\d|[+\-−]\s*rp/i.test(teks), kataUnit: /\d\s*unit\b/i.test(teks) });
    baris.forEach((s) => {
        if (/^\D{0,3}\d{1,2}[.:]\d{2}\b/.test(s) && !/rp/i.test(s)) return;   // jam di status bar HP, mis. "17.25"
        if (tanggalDiBarisScreenshot_(s).length) return;                     // baris tanggal
        if (/\bno\.? ?order\b/i.test(s)) return;

        const l = RD_SS_LABEL.find((x) => x.re.test(s));
        if (l) {
            const m = s.match(l.re);
            const sisa = s.slice(m.index + m[0].length);
            const n = angkaPertamaScreenshotRd_(sisa, gaya);
            if (n !== null) {
                if (nilai[l.jenis] === undefined) nilai[l.jenis] = n;
                kandidat.push(ciri(sisa, n));
            } else if (nilai[l.jenis] === undefined && antre.indexOf(l.jenis) < 0) {
                antre.push(l.jenis);
            }
            return;
        }
        // Baris angka: diawali angka (boleh Rp / + / −), dan angkanya nggak nempel huruf (biar nomor order nggak ikut)
        const m = s.match(/^[^A-Za-z0-9+\-−]*([+\-−]?)\s*(?:rp\.?\s*)?(\d[\d.,]*)(.*)$/i);
        if (!m || (/^[A-Za-z]/.test(m[3]) && !/^\s*unit\b/i.test(m[3]))) return;
        const n = angkaPertamaScreenshotRd_(s, gaya);
        if (n === null) return;
        const c = ciri(s, n);
        if (n >= 1e9 && Number.isInteger(n) && !c.rp) return; // nomor rekening / nomor transaksi, bukan angka transaksi
        kandidat.push(c);
        if (antre.length) nilai[antre.shift()] = n;
    });

    // Cek silang. Udah cocok → selesai. Belum → cari kombinasi yang cocok, utamain yang sama kayak hasil label.
    if (!cocokUnitNavRd_(nilai.uang, nilai.nav, nilai.unit)) {
        const k = kandidat.filter((x) => x.n > 0);
        let terbaik = null;
        let skorTerbaik = -1;
        for (let a = 0; a < k.length; a++) {
            for (let b = 0; b < k.length; b++) {
                for (let c = 0; c < k.length; c++) {
                    if (a === b || b === c || a === c) continue;
                    const uang = k[a], nav = k[b], unit = k[c];
                    if (uang.n < 1000 || nav.n < 10 || !cocokUnitNavRd_(uang.n, nav.n, unit.n)) continue;
                    let skor = 0;
                    if (uang.rp) skor += 2;              // "Rp5,000,000"
                    if (nav.rp) skor += 2;               // "Rp5,339.5638"
                    if (!unit.rp) skor += 2;             // "936.4061"
                    if (unit.kataUnit) skor += 2;        // "12,197.8397 Unit"
                    if (uang.n === nilai.uang) skor += 1; // sama kayak hasil label
                    if (nav.n === nilai.nav) skor += 1;
                    if (unit.n === nilai.unit) skor += 1;
                    if (Number.isInteger(uang.n)) skor += 1;  // uang biasanya bulat
                    if (!Number.isInteger(nav.n)) skor += 1;  // NAV biasanya ada desimalnya
                    if (skor > skorTerbaik) { skorTerbaik = skor; terbaik = { uang: uang.n, nav: nav.n, unit: unit.n }; }
                }
            }
        }
        if (terbaik) Object.assign(nilai, terbaik);
    }
    return nilai;
}

function cocokUnitNavRd_(uang, nav, unit) {
    return uang > 0 && nav > 0 && unit > 0 && Math.abs(unit * nav - uang) <= Math.max(uang * 0.01, 1);
}

/**
 * Tanggal punya label tertentu: di baris labelnya (di belakang label), atau di 1-2 baris bawahnya.
 * Label di kolom kanan ("Unit Diterima NAV Diterima" / "14 Nov 2025 15 Nov 2025") → ambil tanggal ke-2.
 */
function tanggalDekatLabelRd_(baris, re) {
    const i = baris.findIndex((s) => re.test(s) && !/estimasi/i.test(s));
    if (i < 0) return '';
    const m = baris[i].match(re);
    const diBelakang = tanggalDiBarisScreenshot_(baris[i].slice(m.index));
    if (diBelakang.length) return diBelakang[0];
    const urutan = (baris[i].slice(0, m.index).match(/\bditerima\b/gi) || []).length; // label ke berapa di baris itu
    for (let k = i + 1; k <= i + 2 && k < baris.length; k++) {
        if (re.test(baris[k]) || /estimasi/i.test(baris[k])) break;
        const t = tanggalDiBarisScreenshot_(baris[k]);
        if (t.length) return t[Math.min(urutan, t.length - 1)];
    }
    return '';
}

/** Baris diawali / berisi label yang dikenal? */
function labelScreenshotRd_(s) {
    return RD_SS_LABEL.some((l) => l.re.test(s)) || RD_SS_SELESAI.test(s) || /\bno\.? ?order\b/i.test(s);
}

/**
 * Format angka di screenshot: 'en' (12,197.8397 — kayak Bibit) atau 'id' (12.197,8397). '' = nggak jelas.
 * Ditentuin dari seluruh teks biar "Rp447,697" nggak salah kebaca jadi 447,697 (desimal).
 */
function gayaAngkaScreenshotRd_(teks) {
    const s = String(teks);
    const en = (s.match(/\d,\d{3}\.\d/g) || []).length + (s.match(/\d{1,3}(?:,\d{3}){2,}(?![\d,])/g) || []).length;
    const id = (s.match(/\d\.\d{3},\d/g) || []).length + (s.match(/\d{1,3}(?:\.\d{3}){2,}(?![\d.])/g) || []).length;
    if (en > id) return 'en';
    if (id > en) return 'id';
    return '';
}

/** Angka pertama di teks (boleh pakai Rp, +/−). Nggak ada → null. */
function angkaPertamaScreenshotRd_(s, gaya) {
    const m = String(s).match(/([+\-−]?)\s*(?:rp\.?\s*)?(\d[\d.,]*)/i);
    if (!m) return null;
    const angka = m[2].replace(/[.,]$/, '');
    let n;
    if (gaya === 'id') {
        // Gaya Indonesia, tapi unit kadang tetap pakai titik desimal ("968.5953"):
        // titik terakhir yang di belakangnya bukan 3 angka = desimal
        if (angka.indexOf(',') < 0 && /\.(\d{1,2}|\d{4,})$/.test(angka)) n = Number(angka.replace(/\.(?=.*\.)/g, ''));
        else n = Number(angka.replace(/\./g, '').replace(',', '.'));
    } else if (gaya === 'en') {
        if (angka.indexOf('.') < 0 && /,(\d{1,2}|\d{4,})$/.test(angka)) n = Number(angka.replace(/,(?=.*,)/g, '').replace(',', '.'));
        else n = Number(angka.replace(/,/g, ''));
    } else {
        n = angkaDesimalDariSel_(angka);
    }
    if (!Number.isFinite(n)) return null;
    return m[1] === '-' || m[1] === '−' ? -n : n;
}

/* ----------------------------- Hitungan ----------------------------- */

/**
 * Hitung isi 1 produk, urut dari tanggal paling lama (tanggal sama → urutan baris di sheet).
 * list: [{ tanggal: 'yyyy-MM-dd', baris, arah: 'Masuk'/'Keluar', uang, unit }]
 * Balikin:
 *   unit, modal          → sisa unit & modal setelah semua transaksi
 *   keuntunganTotal      → jumlah keuntungan semua penjualan
 *   keuntungan[i]        → keuntungan transaksi ke-i di list (0 buat yang Masuk)
 *   kurang               → null, atau { tanggal, punya, dijual } kalau ada penjualan yang unit-nya kurang
 */
function hitungProdukReksadana_(list) {
    const urutan = list.map((t, i) => i);
    urutan.sort((a, b) => {
        const ta = list[a].tanggal, tb = list[b].tanggal;
        if (ta !== tb) return ta < tb ? -1 : 1;
        return list[a].baris - list[b].baris;
    });

    let unit = 0;
    let modal = 0;
    let total = 0;
    let kurang = null;
    const keuntungan = list.map(() => 0);

    urutan.forEach((i) => {
        const t = list[i];
        if (t.arah === 'Masuk') {
            unit += t.unit;
            modal += t.uang;
            return;
        }
        // Keluar
        if (t.unit > unit + SISA_UNIT_NOL && !kurang) {
            kurang = { tanggal: t.tanggal, punya: bulatkan_(Math.max(unit, 0), DESIMAL_REKSADANA), dijual: t.unit };
        }
        const rataRata = unit > 0 ? modal / unit : 0;
        const unitKeluar = Math.min(t.unit, Math.max(unit, 0));
        const modalKeluar = unitKeluar * rataRata;
        keuntungan[i] = Math.round(t.uang - modalKeluar);
        total += keuntungan[i];
        unit -= t.unit;
        modal -= modalKeluar;
        if (unit <= SISA_UNIT_NOL) {
            unit = 0; // udah habis dijual
            modal = 0;
        }
    });

    return { unit: unit, modal: modal, keuntunganTotal: total, keuntungan: keuntungan, kurang: kurang };
}

/** Tulis kolom keuntungan yang berubah aja (biasanya cuma sedikit baris). */
function tulisKeuntunganReksadana_(sh, kol, list, keuntunganBaru) {
    const k = kol('keuntungan') + 1;
    list.forEach((item, i) => {
        if (Number(item.keuntungan) !== keuntunganBaru[i] || item.keuntunganKosong) {
            sh.getRange(item.baris, k).setValue(keuntunganBaru[i]);
        }
    });
}

function pesanUnitKurang_(produk, kurang) {
    const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: DESIMAL_REKSADANA });
    return 'Unit ' + produk + ' nggak cukup: per ' + kurang.tanggal + ' cuma punya ' + angka(kurang.punya) +
        ' unit, mau dijual ' + angka(kurang.dijual) + ' unit.';
}

/* ------------------------------ Helper ------------------------------ */

function namaUserReksadana_(user) {
    return String(user.email).trim().toLowerCase();
}

function bulatkan_(n, desimal) {
    const f = Math.pow(10, desimal);
    return Math.round(n * f) / f;
}

function rupiahReksadana_(n) {
    return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

/**
 * Cek 1 transaksi + hitung kolom otomatis. Dipakai saveDataReksadanaTransaksi & uploadReksadanaTransaksi.
 * Balikin { isi: { 'nama kolom': nilai }, arah: 'Masuk' / 'Keluar' }. Kalau ada yang salah → throw Error.
 */
function validasiReksadanaTransaksi_(data, master, portfolio, username) {
    const teksJenis = String(data.jenisTransaksi || '').trim();
    if (!teksJenis) throw new Error('Jenis transaksi wajib diisi.');
    const jenis = master.jenisTransaksi.find((j) => j.jenis === teksJenis) ||
        master.jenisTransaksi.find((j) => j.jenis.toLowerCase() === teksJenis.toLowerCase());
    if (!jenis) throw new Error('Jenis transaksi "' + teksJenis + '" nggak ada di sheet Master Jenis Transaksi (atau kolom arah-nya kosong).');

    const teksTgl = String(data.tanggal || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(teksTgl)) throw new Error('Tanggal tidak valid.');
    const tanggal = Utilities.parseDate(teksTgl + ' 12:00', CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
    if (Utilities.formatDate(tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd') !== teksTgl) throw new Error('Tanggal tidak valid.');

    // Produk harus ada di Master Product Reksadana. Jenis reksadana ikut dari master.
    const teksProduk = String(data.produkReksadana || '').trim();
    if (!teksProduk) throw new Error('Produk reksadana wajib diisi.');
    const teksJenisRd = String(data.jenisReksadana || '').trim().toLowerCase();
    let cocok = master.produk.filter((p) => p.produkReksadana === teksProduk);
    if (!cocok.length) cocok = master.produk.filter((p) => p.produkReksadana.toLowerCase() === teksProduk.toLowerCase());
    if (!cocok.length) throw new Error('Produk "' + teksProduk + '" nggak ada di sheet Master Product Reksadana.');
    let produk = cocok[0];
    if (teksJenisRd) {
        produk = cocok.find((p) => p.jenisReksadana.toLowerCase() === teksJenisRd);
        if (!produk) throw new Error('Produk "' + cocok[0].produkReksadana + '" jenisnya ' + cocok[0].jenisReksadana + ', bukan ' + data.jenisReksadana + '.');
    }

    const uang = Number(data.jumlahUang);
    if (!Number.isFinite(uang) || uang <= 0) throw new Error('Jumlah uang harus lebih dari 0.');
    const nav = Number(data.nav);
    if (!Number.isFinite(nav) || nav <= 0) throw new Error('NAV harus lebih dari 0.');
    const unitIsi = Number(data.jumlahUnit || 0);
    if (!Number.isFinite(unitIsi) || unitIsi < 0) throw new Error('Jumlah unit tidak valid.');
    // Jumlah unit kosong → dihitung dari jumlah uang ÷ NAV
    const unit = bulatkan_(unitIsi > 0 ? unitIsi : uang / nav, DESIMAL_REKSADANA);
    if (unit <= 0) throw new Error('Jumlah unit terlalu kecil.');

    return {
        arah: jenis.arah,
        isi: {
            'tanggal': tanggal,
            'tahun': Number(teksTgl.slice(0, 4)),
            'jenis transaksi': jenis.jenis,
            'portfolio': portfolio,
            'jenis reksadana': produk.jenisReksadana,
            'produk reksadana': produk.produkReksadana,
            'jumlah uang': Math.round(uang),
            'nav': bulatkan_(nav, DESIMAL_REKSADANA),
            'jumlah unit': unit,
            'keuntungan': 0,
            'user': username
        }
    };
}

/** 1 baris sheet Reksadana Transaksi → item buat dihitung / ditampilin. Baris kosong / rusak → null. */
function itemReksadana_(baris, kol, nomorBaris, master) {
    const tgl = baris[kol('tanggal')];
    if (!isTanggal_(tgl)) return null;
    const jenis = String(baris[kol('jenis transaksi')]).trim();
    const kosong = baris[kol('keuntungan')] === '' || baris[kol('keuntungan')] === null;
    return {
        baris: nomorBaris,
        tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        jenisTransaksi: jenis,
        arah: arahJenisReksadana_(jenis, master),
        portfolio: String(baris[kol('portfolio')]).trim(),
        jenisReksadana: String(baris[kol('jenis reksadana')]).trim(),
        produkReksadana: String(baris[kol('produk reksadana')]).trim(),
        uang: Number(baris[kol('jumlah uang')]) || 0,
        nav: Number(baris[kol('nav')]) || 0,
        unit: Number(baris[kol('jumlah unit')]) || 0,
        keuntungan: Number(baris[kol('keuntungan')]) || 0,
        keuntunganKosong: kosong,
        user: String(baris[kol('user')]).trim().toLowerCase()
    };
}

/** Transaksi 1 produk di 1 portfolio milik user (yang arah-nya jelas Masuk / Keluar). */
function transaksiProdukReksadana_(rows, kol, master, username, portfolio, produk) {
    const list = [];
    for (let r = 1; r < rows.length; r++) {
        const t = itemReksadana_(rows[r], kol, r + 1, master);
        if (!t || !t.arah || t.user !== username || t.portfolio !== portfolio || t.produkReksadana !== produk) continue;
        list.push(t);
    }
    return list;
}

function itemDariIsi_(isi, arah, nomorBaris) {
    return {
        baris: nomorBaris,
        tanggal: Utilities.formatDate(isi['tanggal'], CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        arah: arah,
        uang: isi['jumlah uang'],
        unit: isi['jumlah unit'],
        keuntungan: 0,
        keuntunganKosong: false
    };
}

/** Arah jenis transaksi dari master. Jenis yang nggak ada di master ditebak dari namanya. */
function arahJenisReksadana_(jenis, master) {
    const j = master.jenisTransaksi.find((x) => x.jenis === jenis);
    if (j) return j.arah;
    if (/beli|pembelian|subscri|top ?up/i.test(jenis)) return 'Masuk';
    if (/jual|penjualan|redemp|redeem/i.test(jenis)) return 'Keluar';
    return '';
}

/** Object { 'nama kolom': nilai } → array 1 baris sesuai urutan header. Kolom yang nggak ada di sheet dilewat. */
function barisDariIsi_(h, isi) {
    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => {
        if (h.indexOf(k) >= 0) baris[h.indexOf(k)] = isi[k];
    });
    return baris;
}

/**
 * Isi sel angka yang bisa desimal (nav, unit) → number.
 * Format Indonesia: titik = ribuan, koma = desimal ('1.234,5678' → 1234.5678).
 * Cuma titik: kalau tiap kelompok di belakangnya 3 angka = ribuan ('1.250.000'), selain itu = desimal ('1234.5678').
 * Kosong → 0, ngaco → NaN.
 */
function angkaDesimalDariSel_(v) {
    if (typeof v === 'number') return v;
    let s = String(v === null || v === undefined ? '' : v).replace(/rp/gi, '').replace(/\s/g, '');
    if (!s) return 0;
    if (!/^-?[\d.,]+$/.test(s)) return NaN;
    if (s.indexOf(',') >= 0) {
        const bagianKoma = s.split(',');
        // Banyak koma & tiap kelompok 3 angka → format Inggris (1,250,000)
        if (bagianKoma.length > 2 && bagianKoma.slice(1).every((x) => /^\d{3}$/.test(x)) && s.indexOf('.') < 0) return Number(s.replace(/,/g, ''));
        // Ada titik di belakang koma → format Inggris (1,234.5678)
        if (s.lastIndexOf('.') > s.lastIndexOf(',')) return Number(s.replace(/,/g, ''));
        return Number(s.replace(/\./g, '').replace(',', '.'));
    }
    const bagian = s.split('.');
    if (bagian.length > 1 && bagian.slice(1).every((x) => /^\d{3}$/.test(x))) return Number(s.replace(/\./g, ''));
    if (bagian.length > 2) return Number(bagian.slice(0, -1).join('') + '.' + bagian[bagian.length - 1]);
    return Number(s);
}

/* ------------------------------ Sheet ------------------------------ */

function sheetPortfolio_() {
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI.name);
    if (!sh) throw new Error('Sheet Master Portfolio belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    // Kolom yang wajib ada = headers di Setup.js (CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI)
    CONFIG.SHEETS.MASTERPORTFOLIOTRANSAKSI.headers.forEach((k) => {
        if (h.indexOf(k) < 0) throw new Error('Kolom "' + k + '" belum ada di sheet Master Portfolio. Jalankan setupSpreadsheet() dulu dari editor.');
    });
    return { sh, h, rows };
}

/** Portfolio milik 1 user: [{ baris, portfolioId, portfolio, keterangan }], urut sesuai sheet. */
function portfolioMilik_(username) {
    const pf = sheetPortfolio_();
    const kol = (k) => pf.h.indexOf(k);
    const hasil = [];
    for (let r = 1; r < pf.rows.length; r++) {
        const b = pf.rows[r];
        const nama = String(b[kol('portfolio')]).trim();
        if (!nama || String(b[kol('user')]).trim().toLowerCase() !== username) continue;
        hasil.push({
            baris: r + 1,
            portfolioId: String(b[kol('portfolio id')]).trim(),
            portfolio: nama,
            keterangan: String(b[kol('keterangan')]).trim()
        });
    }
    return hasil;
}

function cariPortfolio_(username, portfolioId) {
    const id = String(portfolioId || '').trim();
    const pf = id ? portfolioMilik_(username).find((p) => p.portfolioId === id) : null;
    if (!pf) throw new Error('Portfolio nggak ketemu, mungkin udah dihapus. Pilih portfolio lagi ya.');
    return pf;
}

/** Ganti nama portfolio di semua transaksi milik user. Balikin jumlah baris yang diganti. */
function gantiNamaPortfolioDiTransaksi_(username, lama, baru) {
    const trx = sheetReksadanaTransaksi_();
    const kPortfolio = trx.h.indexOf('portfolio');
    const kUser = trx.h.indexOf('user');
    const n = trx.rows.length - 1;
    if (n < 1) return 0;
    let diganti = 0;
    const kolom = [];
    for (let r = 1; r < trx.rows.length; r++) {
        const b = trx.rows[r];
        let nilai = b[kPortfolio];
        if (String(b[kUser]).trim().toLowerCase() === username && String(nilai).trim() === lama) {
            nilai = baru;
            diganti++;
        }
        kolom.push([nilai]);
    }
    if (diganti) trx.sh.getRange(2, kPortfolio + 1, n, 1).setValues(kolom);
    return diganti;
}

/**
 * Baca semua master. ketat = true → sheet yang gagal kebaca langsung throw (dipakai pas simpan).
 * ketat = false → alasannya dikumpulin di galat (dipakai halaman, biar list tetap tampil).
 */
function masterReksadana_(ketat) {
    const hasil = { jenisTransaksi: [], jenisReksadana: [], produk: [], galat: [] };
    const coba = (nama, fungsi) => {
        try {
            fungsi();
        } catch (e) {
            if (ketat) throw e;
            hasil.galat.push(nama + ' belum kebaca: ' + e.message);
        }
    };

    coba('Master Jenis Transaksi', () => {
        const { h, rows } = sheetJenisTransaksi_(); // ada di SahamTransaksi.js
        const kol = (k) => h.indexOf(k);
        const sudah = {};
        rows.slice(1).forEach((r) => {
            const jenis = String(r[kol('jenis')]).trim();
            const arah = String(r[kol('arah')]).trim().toLowerCase();
            if (!jenis || sudah[jenis] || (arah !== 'masuk' && arah !== 'keluar')) return; // tanpa arah = nggak bisa dihitung
            sudah[jenis] = true;
            hasil.jenisTransaksi.push({ jenis: jenis, arah: arah === 'masuk' ? 'Masuk' : 'Keluar', keterangan: String(r[kol('keterangan')]).trim() });
        });
    });

    coba('Master Jenis Reksadana', () => {
        const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MASTERJENISREKSADANATRANSAKSI.name);
        if (!sh) throw new Error('sheet-nya belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
        const rows = sh.getDataRange().getValues();
        const h = rows[0].map((x) => String(x).trim().toLowerCase());
        const kol = (k) => h.indexOf(k);
        if (kol('jenis reksadana') < 0) throw new Error('kolom "jenis reksadana" belum ada.');
        rows.slice(1).forEach((r) => {
            const jenis = String(r[kol('jenis reksadana')]).trim();
            if (jenis) hasil.jenisReksadana.push({ jenisReksadana: jenis, keterangan: kol('keterangan') >= 0 ? String(r[kol('keterangan')]).trim() : '' });
        });
    });

    coba('Master Product Reksadana', () => {
        const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MASTERPRODUCTREKSADANATRANSAKSI.name);
        if (!sh) throw new Error('sheet-nya belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
        const rows = sh.getDataRange().getValues();
        const h = rows[0].map((x) => String(x).trim().toLowerCase());
        const kol = (k) => h.indexOf(k);
        ['jenis reksadana', 'produk reksadana'].forEach((k) => {
            if (kol(k) < 0) throw new Error('kolom "' + k + '" belum ada.');
        });
        rows.slice(1).forEach((r) => {
            const produk = String(r[kol('produk reksadana')]).trim();
            if (!produk) return;
            hasil.produk.push({
                id: kol('id') >= 0 ? String(r[kol('id')]).trim() : '',
                jenisReksadana: String(r[kol('jenis reksadana')]).trim(),
                produkReksadana: produk,
                keterangan: kol('keterangan') >= 0 ? String(r[kol('keterangan')]).trim() : ''
            });
        });
    });

    if (ketat) {
        if (!hasil.jenisTransaksi.length) throw new Error('Master Jenis Transaksi belum punya jenis dengan arah Masuk / Keluar.');
        if (!hasil.produk.length) throw new Error('Sheet Master Product Reksadana masih kosong.');
    }
    return hasil;
}
