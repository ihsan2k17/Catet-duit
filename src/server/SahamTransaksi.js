const KEY_SAHAM_TRANSAKSI = 'sahamtransaksi';
const BATAS_UPLOAD_SAHAM = 500; // maksimal baris sekali upload file
// Kolom file upload (= kolom template di halaman Saham). Tahun, total, user dihitung otomatis.
const KOLOM_UPLOAD_SAHAM = ['tanggal', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'ppn'];

/**
 * Isi sheet Master Jenis Transaksi.
 * getJenisTransaksi(token)              → semua jenis (dipakai halaman Saham buat tanda +/−)
 * getJenisTransaksi(token, 'Pembelian') → cuma jenis itu (dipakai buat validasi pas simpan)
 */
function getJenisTransaksi(token, jenis) {
    wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
    const { h, rows } = sheetJenisTransaksi_();
    const kol = (nama) => h.indexOf(nama);
    const cari = String(jenis || '').trim();
    const data = rows.slice(1)
        .filter((r) => String(r[kol('jenis')]).trim() !== '')
        .filter((r) => !cari || String(r[kol('jenis')]).trim() === cari)
        .map((r) => ({
            jenisId: String(r[kol('jenis id')]),
            jenis: String(r[kol('jenis')]).trim(),
            keterangan: String(r[kol('keterangan')]),
            arah: String(r[kol('arah')]).trim()
        }));
    return data;
}

/**
 * Isi sheet Master Jenis Saham.
 * getJenisSaham(token)         → semua kode saham (buat saran di form)
 * getJenisSaham(token, 'bbca') → kode itu aja. Ejaan yang persis sama didahulukan,
 *                                kalau nggak ada baru dicocokin tanpa peduli huruf besar/kecil.
 */
function getJenisSaham(token, kode) {
    wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
    const { h, rows } = sheetJenisSaham_();
    const kol = (nama) => h.indexOf(nama);
    const data = rows.slice(1)
        .filter((r) => String(r[kol('jenis saham')]).trim() !== '')
        .map((r) => ({
            jenisSahamId: String(r[kol('jenis saham id')]),
            jenisSaham: String(r[kol('jenis saham')]).trim(),
            keterangan: String(r[kol('keterangan')]).trim()
        }));
    return String(kode || '').trim() ? cariSaham_(data, kode) : data;
}

function getDataSahamTransaksi(token) {
    const user = wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
    const username = String(user.email).trim().toLowerCase();
    const { h, rows } = sheetSahamTransaksi_();
    const kol = (nama) => h.indexOf(nama);
    const number = (v) => Number(v) || 0;
    const kursRupiah = (v) => number(v).toLocaleString('id-ID', { style: 'currency', currency: 'IDR' });
    const dateFormat = (v) => (isTanggal_(v) ? Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd') : '');
    const data = rows.slice(1)
        .filter((r) => r[kol('user')] === username)
        .map((r, i) => ({
            tanggal: dateFormat(r[kol('tanggal')]),
            tahun: r[kol('tahun')],
            jenis: r[kol('jenis')],
            rekeningDanaNasabah: r[kol('rekening dana nasabah')],
            jenisSaham: r[kol('jenis saham')],
            satuanLot: r[kol('satuan lot')],
            hargaPerLembar: number(r[kol('harga per lembar')]),
            totalHargaDalamLot: number(r[kol('total harga dalam lot')]),
            ppn: number(r[kol('ppn')]),
            wd: number(r[kol('wd')])
        }))
        .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
    return data;
}

/**
 * Simpan 1 transaksi saham baru (dari modal "Tambah record").
 * data: { tanggal: 'yyyy-MM-dd', jenis, rekeningDanaNasabah, jenisSaham, satuanLot, hargaPerLembar, ppn?, wd? }
 */
function saveDataSahamTransaksi(token, data) {
    const user = wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
    const username = String(user.email).trim().toLowerCase();
    data = data || {};
    const isi = validasiSahamTransaksi_(data, getJenisTransaksi(token), getJenisSaham(token), username);

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const { sh, h } = sheetSahamTransaksi_();
        sh.appendRow(barisSahamTransaksi_(h, isi));
    } finally {
        lock.releaseLock();
    }
    // Diisi dari screenshot (ada bacaId)? Catat tebakan vs yang disimpen ke Log Baca Saham (BelajarTransaksiSaham.js)
    if (data.bacaId) {
        catatHasilBacaSaham_(user, data.bacaId, {
            jenisSaham: isi['jenis saham'],
            jenis: isi['jenis'],
            tanggal: Utilities.formatDate(isi['tanggal'], CONFIG.TIMEZONE, 'yyyy-MM-dd'),
            satuanLot: isi['satuan lot'],
            hargaPerLembar: isi['harga per lembar'],
            ppn: isi['ppn']
        });
    }
    return { ok: true, pesan: 'Transaksi saham tersimpan.' };
}

/**
 * Upload banyak transaksi dari file Excel (template dari halaman Saham).
 * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
 *
 * Alurnya:
 *  1. File Excel disimpen sementara di Drive pemilik script & diubah jadi Google Sheet biar bisa dibaca.
 *  2. Isinya dibaca, file sementara LANGSUNG DIHAPUS permanen (walaupun di tengah jalan error).
 *  3. Tiap baris dicek pakai validasiSahamTransaksi_ (sama kayak "Tambah record"), di-looping.
 *  4. Baris yang bener disimpen sekaligus, yang salah dilewatin.
 * Balikin hasil per baris (Berhasil / Gagal + alasannya) buat dibikin file hasil di browser.
 */
function uploadSahamTransaksi(token, file) {
    const user = wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
    const username = String(user.email).trim().toLowerCase();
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

    const tipe = /\.xls$/i.test(nama) ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const { nilai, zonaWaktu } = bacaExcelSementara_(Utilities.newBlob(bytes, tipe, nama));

    // Cari baris header (baris pertama yang ada isinya)
    const awal = nilai.findIndex((r) => r.some((c) => String(c).trim() !== ''));
    if (awal < 0) return { ok: false, pesan: 'File-nya kosong.' };
    const header = nilai[awal].map((c) => String(c).trim().toLowerCase().replace(/\s+/g, ' '));
    const kolom = {};
    KOLOM_UPLOAD_SAHAM.forEach((k) => (kolom[k] = header.indexOf(k)));
    const hilang = KOLOM_UPLOAD_SAHAM.filter((k) => k !== 'ppn' && kolom[k] < 0);
    if (hilang.length) {
        return { ok: false, pesan: 'Kolom ' + hilang.map((k) => '"' + k + '"').join(', ') + ' nggak ada di file. Pakai file template ya.' };
    }

    const barisData = [];
    nilai.slice(awal + 1).forEach((r, i) => {
        if (r.some((c) => String(c).trim() !== '')) barisData.push({ baris: awal + i + 2, sel: r }); // nomor baris kayak di Excel
    });
    if (!barisData.length) return { ok: false, pesan: 'Belum ada baris transaksi di bawah header.' };
    if (barisData.length > BATAS_UPLOAD_SAHAM) {
        return { ok: false, pesan: 'Maksimal ' + BATAS_UPLOAD_SAHAM + ' baris sekali upload, file ini ada ' + barisData.length + '. Pecah jadi beberapa file ya.' };
    }

    // Master dibaca sekali aja, bukan tiap baris
    const daftarJenis = getJenisTransaksi(token);
    const daftarSaham = getJenisSaham(token);

    const hasil = [];
    const siapSimpan = [];
    barisData.forEach(({ baris, sel }) => {
        const ambil = (k) => (kolom[k] < 0 || sel[kolom[k]] === undefined ? '' : sel[kolom[k]]);
        const teksJenis = String(ambil('jenis')).trim();
        const jenisMaster = daftarJenis.find((j) => j.jenis.toLowerCase() === teksJenis.toLowerCase());
        const tanggal = tanggalDariSel_(ambil('tanggal'), zonaWaktu);
        const data = {
            tanggal: tanggal,
            jenis: jenisMaster ? jenisMaster.jenis : teksJenis,
            rekeningDanaNasabah: String(ambil('rekening dana nasabah')).trim(),
            jenisSaham: String(ambil('jenis saham')).trim(),
            satuanLot: angkaDariSel_(ambil('satuan lot')),
            hargaPerLembar: angkaDariSel_(ambil('harga per lembar')),
            ppn: angkaDariSel_(ambil('ppn'))
        };
        // Yang ditulis balik ke file hasil: isi yang udah dirapihin, atau teks aslinya kalau nggak kebaca
        const tampil = {
            baris: baris,
            tanggal: tanggal || String(ambil('tanggal')).trim(),
            jenis: data.jenis,
            rekeningDanaNasabah: data.rekeningDanaNasabah,
            jenisSaham: (cariSaham_(daftarSaham, data.jenisSaham)[0] || {}).jenisSaham || data.jenisSaham.toUpperCase(),
            satuanLot: Number.isFinite(data.satuanLot) ? data.satuanLot : String(ambil('satuan lot')),
            hargaPerLembar: Number.isFinite(data.hargaPerLembar) ? data.hargaPerLembar : String(ambil('harga per lembar')),
            ppn: Number.isFinite(data.ppn) ? data.ppn : String(ambil('ppn'))
        };
        try {
            if (!tanggal) throw new Error(String(ambil('tanggal')).trim() ? 'Tanggal "' + String(ambil('tanggal')).trim() + '" nggak kebaca.' : 'Tanggal kosong.');
            siapSimpan.push(validasiSahamTransaksi_(data, daftarJenis, daftarSaham, username));
            hasil.push(Object.assign(tampil, { status: 'Berhasil', keterangan: '' }));
        } catch (e) {
            hasil.push(Object.assign(tampil, { status: 'Gagal', keterangan: e.message }));
        }
    });

    if (siapSimpan.length) {
        const lock = LockService.getScriptLock();
        lock.waitLock(20000);
        try {
            const { sh, h } = sheetSahamTransaksi_();
            const rows = siapSimpan.map((isi) => barisSahamTransaksi_(h, isi));
            sh.getRange(sh.getLastRow() + 1, 1, rows.length, h.length).setValues(rows); // 1x tulis, jauh lebih cepet dari appendRow berkali-kali
        } finally {
            lock.releaseLock();
        }
    }

    const gagal = hasil.length - siapSimpan.length;
    return {
        ok: true,
        berhasil: siapSimpan.length,
        gagal: gagal,
        hasil: hasil,
        pesan: siapSimpan.length + ' transaksi berhasil masuk' + (gagal ? ', ' + gagal + ' gagal.' : '.')
    };
}


/**
 * Simpen file Excel sementara di Drive sebagai Google Sheet, baca isinya, terus hapus permanen.
 * Sheet yang dibaca: "Transaksi" kalau ada, kalau nggak sheet pertama.
 */
function bacaExcelSementara_(blob) {
    const namaSementara = 'catetduit-upload-saham-' + Utilities.getUuid();
    let id = null;
    try {
        if (Drive.Files.create) {
            // Drive API v3: mimeType Google Sheets = otomatis di-convert
            id = Drive.Files.create({ name: namaSementara, mimeType: MimeType.GOOGLE_SHEETS }, blob, { fields: 'id' }).id;
        } else {
            // Drive API v2
            id = Drive.Files.insert({ title: namaSementara, mimeType: MimeType.GOOGLE_SHEETS }, blob, { convert: true }).id;
        }
        const ss = SpreadsheetApp.openById(id);
        const sh = ss.getSheetByName('Transaksi') || ss.getSheets()[0];
        return { nilai: sh.getDataRange().getValues(), zonaWaktu: ss.getSpreadsheetTimeZone() };
    } finally {
        if (id) {
            try {
                Drive.Files.remove(id);
            } catch (e) {
                try {
                    DriveApp.getFileById(id).setTrashed(true);
                } catch (e2) {
                    console.warn('File upload sementara gagal dihapus: ' + id);
                }
            }
        }
    }
}

/** Isi sel tanggal → 'yyyy-MM-dd'. Bisa tanggal Excel, atau teks '2026-12-17' / '17/12/2026'. Nggak kebaca → '' */
function tanggalDariSel_(v, zonaWaktu) {
    if (isTanggal_(v)) return Utilities.formatDate(v, zonaWaktu || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const s = String(v || '').trim().split(/[ T]/)[0];
    let y, m, d, x;
    if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [d, m, y] = [x[1], x[2], x[3]];
    else return '';
    [y, m, d] = [Number(y), Number(m), Number(d)];
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

/** Isi sel angka → number. '9000', '9.000', 'Rp 9.000', '9000,00' → 9000. Kosong → 0, ngaco → NaN */
function angkaDariSel_(v) {
    if (typeof v === 'number') return v;
    const s = String(v || '').replace(/rp/gi, '').replace(/\s/g, '');
    if (!s) return 0;
    if (!/^-?[\d.,]+$/.test(s)) return NaN;
    const desimal = s.match(/^(.*)[.,](\d{1,2})$/); // 1-2 digit di belakang titik/koma = desimal
    if (desimal) return Number(desimal[1].replace(/[.,]/g, '') + '.' + desimal[2]);
    return Number(s.replace(/[.,]/g, ''));
}

/**
 * Cek 1 transaksi + hitung kolom otomatis. Dipakai saveDataSahamTransaksi & uploadSahamTransaksi.
 * daftarJenis = getJenisTransaksi(token), daftarSaham = getJenisSaham(token).
 * Balikin object { 'nama kolom': nilai }. Kalau ada yang salah → throw Error dengan pesannya.
 */
function validasiSahamTransaksi_(data, daftarJenis, daftarSaham, username) {
    const jenis = String(data.jenis || '').trim();
    const jenisCocok = jenis ? daftarJenis.filter((j) => j.jenis === jenis) : [];
    if (!jenisCocok.length) throw new Error('Jenis transaksi tidak valid. Pastikan jenis transaksi ada di sheet Master Jenis Transaksi.');

    const teksTgl = String(data.tanggal || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(teksTgl)) throw new Error('Tanggal tidak valid.');
    const tanggal = Utilities.parseDate(teksTgl + ' 12:00', CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
    if (Utilities.formatDate(tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd') !== teksTgl) throw new Error('Tanggal tidak valid.');

    // Kode saham harus ada di Master Jenis Saham. Ejaan disimpen persis kayak di master (biasanya huruf besar semua).
    const kodeSaham = String(data.jenisSaham || '').trim();
    if (!kodeSaham) throw new Error('Jenis saham wajib diisi.');
    const sahamCocok = cariSaham_(daftarSaham, kodeSaham);
    if (!sahamCocok.length) throw new Error('Kode saham "' + kodeSaham.toUpperCase() + '" nggak ada di sheet Master Jenis Saham.');

    const rekeningDanaNasabah = teksAman_(data.rekeningDanaNasabah, 100);
    if (!rekeningDanaNasabah) throw new Error('Rekening dana nasabah (RDN) wajib diisi.');

    const satuanLot = Number(data.satuanLot);
    if (!Number.isInteger(satuanLot) || satuanLot < 1) throw new Error('Satuan lot harus angka bulat, minimal 1.');
    const hargaPerLembar = Number(data.hargaPerLembar);
    if (!Number.isFinite(hargaPerLembar) || hargaPerLembar <= 0) throw new Error('Harga per lembar harus lebih dari 0.');
    const ppn = Number(data.ppn || 0);
    const wd = Number(data.wd || 0);
    if (!Number.isFinite(ppn) || ppn < 0) throw new Error('PPN tidak valid.');
    if (!Number.isFinite(wd) || wd < 0) throw new Error('WD tidak valid.');

    return {
        'tanggal': tanggal,
        'tahun': Number(teksTgl.slice(0, 4)),
        'jenis': jenisCocok[0].jenis,
        'rekening dana nasabah': rekeningDanaNasabah,
        'jenis saham': sahamCocok[0].jenisSaham,
        'satuan lot': satuanLot,
        'harga per lembar': Math.round(hargaPerLembar),
        'total harga dalam lot': satuanLot * 100 * Math.round(hargaPerLembar),
        'ppn': Math.round(ppn),
        'wd': Math.round(wd),
        'user': username
    };
}

/** Object { 'nama kolom': nilai } → array 1 baris sesuai urutan header sheet. */
function barisSahamTransaksi_(h, isi) {
    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => (baris[h.indexOf(k)] = isi[k]));
    return baris;
}

/** Cari kode saham di daftar master: ejaan persis didahulukan, kalau nggak ada baru tanpa peduli huruf besar/kecil. */
function cariSaham_(daftarSaham, kode) {
    const cari = String(kode || '').trim();
    if (!cari) return [];
    const persis = daftarSaham.filter((s) => s.jenisSaham === cari);
    return persis.length ? persis : daftarSaham.filter((s) => s.jenisSaham.toUpperCase() === cari.toUpperCase());
}

/**
 * Baca screenshot detail order dari aplikasi sekuritas (yang statusnya udah matched),
 * buat ngisi form "Tambah record". Nggak nyimpen apa-apa: user tetap ngecek & klik Simpan sendiri.
 * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
 * Gambarnya cuma disimpen sebentar di Drive buat di-OCR (ocrDrive_ di Struk.js), abis itu langsung dihapus.
 */
function bacaScreenshotSaham(token, file) {
    const user = wajibAkses_(token, KEY_SAHAM_TRANSAKSI);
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
    if (!teks.trim()) return { ok: false, pesan: 'Nggak ada tulisan yang kebaca. Pastiin screenshot-nya halaman detail order.' };
    const hariIni = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    // Master gagal kebaca (mis. kolom belum ada)? Tetap baca yang lain, alasannya dikasih tau.
    const galat = [];
    let daftarJenis = [];
    let daftarSaham = [];
    try { daftarJenis = getJenisTransaksi(token); } catch (e) { galat.push('Master Jenis Transaksi belum kebaca: ' + e.message); }
    try { daftarSaham = getJenisSaham(token); } catch (e) { galat.push('Master Jenis Saham belum kebaca: ' + e.message); }
    const hasil = bacaTeksScreenshotSaham_(teks, daftarJenis, daftarSaham, hariIni);
    hasil.catatan = galat.concat(hasil.catatan);
    // Simpen tebakan sementara: pas Simpan, dibandingin sama yang beneran disimpen → Log Baca Saham (BelajarTransaksiSaham.js)
    hasil.bacaId = simpanBacaSahamSementara_(user, teks, {
        kode: hasil.kode, jenis: hasil.jenis, tanggal: hasil.tanggal, lot: hasil.lot, harga: hasil.harga, fee: hasil.fee
    });
    // Daftar master terbaru ikut dikirim, biar dropdown di browser bisa disegerin kalau datanya ketinggalan
    return Object.assign({ ok: true, teks: teks.slice(0, 3000), daftarJenis: daftarJenis, daftarSaham: daftarSaham }, hasil);
}

/** 6242500 → '6.242.500' */
function ribuanSs_(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/* ---------- Baca screenshot order saham (dari aplikasi sekuritas) ----------
   Teks hasil OCR bisa keluar dalam 3 bentuk:
     - satu baris:     "Price 5,675"
     - kolom kepisah:  semua label dulu, baru semua nilai di bawahnya
     - selang-seling:  "Price" / "5,675" / "Lot Done" / "11" ...
   Jadi lot & harga dicari pakai hitungan: lot × 100 × harga = nominal (Amount / Nominal Order),
   label (Harga, Lot, "Rp", "x Lot") cuma buat nentuin mana lot mana harga. */

const SS_BULAN = {
    jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3,
    apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
    agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12
};

// Label → jenis nilai. Dicocokin dari awal baris, yang paling panjang duluan.
const SS_LABEL = [
    ['harga', ['harga', 'price', 'avg price', 'average price', 'harga rata-rata', 'harga rata rata', 'done price', 'harga done', 'harga match', 'matched price']],
    ['lot', ['lot', 'lot done', 'jumlah lot', 'lot matched', 'matched lot', 'done lot', 'filled lot', 'lot terisi']],
    ['lembar', ['lembar', 'shares', 'jumlah lembar', 'total lembar', 'jumlah lembar saham', 'lembar saham', 'total lembar saham', 'jumlah saham']],
    ['nominal', ['nominal order', 'nominal', 'amount', 'nilai', 'nilai order', 'nilai transaksi', 'gross amount', 'value']],
    ['fee', ['biaya transaksi', 'total fee', 'fee', 'biaya', 'komisi', 'commission', 'total biaya', 'ppn', 'pajak', 'pajak transaksi', 'pajak penjualan']],
    ['total', ['total transaksi', 'net amount', 'total', 'total amount', 'jumlah bayar', 'total pembayaran', 'total bayar', 'total payment']],
    ['tanggal', ['waktu', 'date', 'tanggal', 'tgl', 'time', 'tanggal order', 'order date']],
    ['abaikan', ['idx order id', 'order id', 'status', 'tipe order', 'periode', 'durasi pengiriman', 'realized gain', 'realized profit and loss (net)',
        'realized profit and loss', 'realized pnl', 'expiry', 'order type']]
].reduce((semua, [jenis, daftar]) => semua.concat(daftar.map((l) => ({ jenis: jenis, label: l }))), [])
    .sort((a, b) => b.label.length - a.label.length);

/** { jenis, sisa } kalau baris diawali label yang dikenal, kalau nggak null */
function labelScreenshot_(s) {
    const kecil = s.toLowerCase();
    for (const l of SS_LABEL) {
        if (kecil.indexOf(l.label) === 0 && !/[a-z0-9]/.test(kecil.charAt(l.label.length))) {
            return { jenis: l.jenis, sisa: s.slice(l.label.length).replace(/^[\s:=-]+/, '') };
        }
    }
    return null;
}

/** Semua tanggal di 1 baris → ['yyyy-MM-dd', ...]. Yang nggak valid dilewat. */
function tanggalDiBarisScreenshot_(s) {
    const hasil = [];
    const re = /(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|(\d{1,2})[/-](\d{1,2})[/-](\d{4})|(\d{4})-(\d{1,2})-(\d{1,2})/g;
    let m;
    while ((m = re.exec(s))) {
        let y, b, d;
        if (m[1]) { d = +m[1]; b = SS_BULAN[m[2].toLowerCase()]; y = +m[3]; }
        else if (m[4]) { d = +m[4]; b = +m[5]; y = +m[6]; }
        else { y = +m[7]; b = +m[8]; d = +m[9]; }
        if (!b) continue;
        const t = new Date(Date.UTC(y, b - 1, d));
        if (t.getUTCFullYear() !== y || t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) continue;
        hasil.push(y + '-' + String(b).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
    }
    return hasil;
}

function bacaTeksScreenshotSaham_(teks, daftarJenis, daftarSaham, hariIni) {
    const baris = String(teks || '').split(/\r?\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const semua = baris.join('\n');
    const catatan = [];

    // 1. Kode saham
    const kode = kodeScreenshot_(semua, daftarSaham);

    // 2. Jenis: kata beli / jual yang paling awal muncul di teks (lihat SS_KATA_JENIS)
    const jenisKetemu = jenisScreenshot_(semua, daftarJenis);
    const jenis = jenisKetemu.jenis;
    const arah = jenisKetemu.arah;

    // 3. Tanggal: yang di baris berlabel (Waktu / Date) duluan, tanggal "dana diproses pada ..." dilewat
    const kandidatTgl = [];
    baris.forEach((s, i) => {
        const lab = labelScreenshot_(s);
        const settle = /diproses|selesai|settle|dana\b/i.test(s) || (i > 0 && /diproses|selesai|settle/i.test(baris[i - 1]));
        tanggalDiBarisScreenshot_(s).forEach((iso) => {
            if (iso <= hariIni) kandidatTgl.push({ iso: iso, berlabel: !!lab && lab.jenis === 'tanggal', settle: settle });
        });
    });
    const tgl = kandidatTgl.find((k) => k.berlabel) || kandidatTgl.find((k) => !k.settle) || null;

    // 4. Angka
    const a = angkaScreenshot_(baris, catatan);

    return {
        kode: kode.kode,
        kodeDiMaster: kode.diMaster,
        arah: arah,
        jenis: jenis,
        tanggal: tgl ? tgl.iso : '',
        lot: a.lot,
        harga: a.harga,
        nominal: a.nominal,
        fee: a.fee,
        cocok: !!(a.lot && a.harga && a.nominal && a.lot * 100 * a.harga === a.nominal),
        catatan: catatan
    };
}

function kodeScreenshot_(teks, daftarSaham) {
    const cari = (flag) => {
        let terbaik = null;
        daftarSaham.forEach((s) => {
            if (!/^[A-Za-z0-9]{2,7}$/.test(s.jenisSaham)) return;
            const m = new RegExp('(^|[^A-Za-z0-9])' + s.jenisSaham + '(?![A-Za-z0-9])', flag).exec(teks);
            if (m && (!terbaik || m.index < terbaik.index)) terbaik = { kode: s.jenisSaham, index: m.index };
        });
        return terbaik;
    };
    // a. kode dari master yang paling awal muncul (huruf persis dulu, baru tanpa peduli besar/kecil)
    const persis = cari('') || cari('i');
    if (persis) return { kode: persis.kode, diMaster: true };
    // b. nama perusahaan dari keterangan master
    const kecil = teks.toLowerCase();
    const lewatNama = daftarSaham.find((s) => {
        const nama = String(s.keterangan || '').toLowerCase().replace(/[\s.]*tbk\.?$/, '').trim();
        return nama.length >= 6 && kecil.indexOf(nama) >= 0;
    });
    if (lewatNama) return { kode: lewatNama.jenisSaham, diMaster: true };
    // c. tebakan: kata 4 huruf besar di samping BUY / SELL / Beli / Jual (belum ada di master)
    const m = teks.match(/\b(?:BUY|SELL)\s+([A-Z]{4})\b/) || teks.match(/\b([A-Z]{4})\s+(?:Beli|Jual|BELI|JUAL)\b/);
    return { kode: m ? m[1] : '', diMaster: false };
}

// Kata di screenshot order → jenis di Master Jenis Transaksi.
// Mau nambah kata / jenis lain? Tambahin aja di sini.
const SS_KATA_JENIS = [
    { jenis: 'Pembelian', arah: 'Masuk', kata: ['buy', 'beli', 'order beli', 'pembelian'] },
    { jenis: 'Penjualan', arah: 'Keluar', kata: ['sell', 'jual', 'order jual', 'penjualan'] }
];

/**
 * Jenis dari kata yang paling awal muncul di teks (huruf besar/kecil bebas, harus kata utuh).
 * Jadi tulisan "beli dan jual" di bagian bawah screenshot nggak ngaruh, yang dipakai judul / label di atas.
 * Nama jenisnya ngikutin ejaan di Master Jenis Transaksi kalau ada.
 */
function jenisScreenshot_(teks, daftarJenis) {
    let terbaik = null;
    SS_KATA_JENIS.forEach((j) => {
        j.kata.forEach((kata) => {
            const pola = kata.replace(/\s+/g, '\\s+');
            const m = new RegExp('(^|[^a-z0-9])' + pola + '(?![a-z0-9])', 'i').exec(teks);
            if (!m) return;
            const posisi = m.index + m[1].length;
            if (!terbaik || posisi < terbaik.posisi || (posisi === terbaik.posisi && kata.length > terbaik.kata.length)) {
                terbaik = { posisi: posisi, kata: kata, jenis: j.jenis, arah: j.arah };
            }
        });
    });
    if (!terbaik) return { jenis: '', arah: '' };
    const diMaster = (daftarJenis || []).find((x) => String(x.jenis).trim().toLowerCase() === terbaik.jenis.toLowerCase());
    return { jenis: diMaster ? diMaster.jenis : terbaik.jenis, arah: terbaik.arah };
}

function angkaScreenshot_(baris, catatan) {
    // Kumpulin semua angka + petunjuknya
    const nums = [];
    const labelBaris = baris.map((s) => labelScreenshot_(s));
    const cumaLabel = (i) => i >= 0 && i < baris.length && !!labelBaris[i] && !labelBaris[i].sisa;
    const posisiLabel = {};
    baris.forEach((s, i) => {
        const lab = labelBaris[i];
        if (lab && !(lab.jenis in posisiLabel)) posisiLabel[lab.jenis] = i;
        if (lab && (lab.jenis === 'abaikan' || lab.jenis === 'tanggal')) return;
        // label dari baris itu sendiri, atau dari baris sebelumnya kalau polanya selang-seling
        let jenisLabel = lab ? lab.jenis : '';
        if (!lab && cumaLabel(i - 1) && (i + 1 >= baris.length || cumaLabel(i + 1))) jenisLabel = labelBaris[i - 1].jenis;
        if (jenisLabel === 'abaikan' || jenisLabel === 'tanggal') return;

        const bersih = (lab ? lab.sisa : s)
            .replace(/(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{1,2}-\d{1,2}/g, ' ') // tanggal
            .replace(/\b\d{1,2}[:.]\d{2}(?![\d.,])/g, ' '); // jam (15:23, 16.32)
        const re = /(Rp\.?\s?)?([+-]?)(\d[\d.,]*)(\s*%|\s*lot\b|\s*s\b|[A-Za-z])?/gi;
        let m;
        while ((m = re.exec(bersih))) {
            const akhiran = (m[4] || '').trim().toLowerCase();
            if (m[2] || akhiran === '%' || akhiran === 's' || (akhiran && akhiran !== 'lot')) continue; // +525.855, 9,22%, 0,001 s, 3x
            const raw = m[3].replace(/[.,]$/, '');
            let nilai;
            if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) nilai = Number(raw.replace(/[.,]/g, ''));
            else if (/^\d+$/.test(raw)) nilai = Number(raw);
            else continue;
            if (!(nilai > 0) || nilai > 1e12) continue; // order id dll.
            nums.push({ nilai: nilai, urut: nums.length, rp: !!m[1], lotAkhiran: akhiran === 'lot', label: jenisLabel });
        }
    });

    const pertama = (jenis) => nums.find((n) => n.label === jenis);
    let nominalLabel = pertama('nominal');

    // Cari pasangan lot × 100 × harga = nominal
    let terbaik = null;
    nums.forEach((c) => {
        if (c.label && c.label !== 'nominal') return;
        nums.forEach((x) => {
            nums.forEach((y) => {
                if (x === y || x === c || y === c) return;
                if (!Number.isInteger(x.nilai) || x.nilai * 100 * y.nilai !== c.nilai) return;
                const lot = x, harga = y; // coba x = lot, y = harga
                let skor = c.label === 'nominal' ? 4 : 0;
                if (lot.lotAkhiran || lot.label === 'lot') skor += 5;
                if (harga.label === 'harga') skor += 5;
                if (lot.label === 'harga' || harga.label === 'lot' || lot.label === 'fee' || harga.label === 'fee') skor -= 8;
                if (harga.rp && !lot.rp) skor += 2;
                if (lot.rp) skor -= 3;
                // kolom kepisah: urutan nilai ngikutin urutan label (Harga / Price biasanya sebelum Lot)
                if ('harga' in posisiLabel && 'lot' in posisiLabel) {
                    if ((posisiLabel.harga < posisiLabel.lot) === (harga.urut < lot.urut)) skor += 1;
                }
                // angka yang saling deket lebih meyakinkan (nggak nyomot angka nyasar dari judul / status bar)
                skor -= (Math.max(lot.urut, harga.urut, c.urut) - Math.min(lot.urut, harga.urut, c.urut)) * 0.1;
                if (!terbaik || skor > terbaik.skor) terbaik = { skor: skor, lot: lot, harga: harga, nominal: c };
            });
        });
    });

    let lot, harga, nominal;
    if (terbaik) {
        lot = terbaik.lot.nilai;
        harga = terbaik.harga.nilai;
        nominal = terbaik.nominal.nilai;
    } else {
        // Nggak ketemu pasangan yang pas: pakai yang berlabel, terus coba benerin pakai nominal
        const lembar = pertama('lembar');
        lot = (pertama('lot') || nums.find((n) => n.lotAkhiran) || {}).nilai || (lembar && lembar.nilai % 100 === 0 ? lembar.nilai / 100 : 0);
        harga = (pertama('harga') || nums.find((n) => n.rp && !n.label && !n.lotAkhiran) || {}).nilai || 0; // cadangan: angka "Rp..." pertama
        nominal = (nominalLabel || {}).nilai || 0;
        if (harga && nominal && lot * 100 * harga !== nominal && nominal % (100 * harga) === 0) {
            if (lot) catatan.push('Lot kebaca ' + lot + ', tapi dari nominal Rp ' + ribuanSs_(nominal) + ' harusnya ' + nominal / (100 * harga) + '. Dipakai ' + nominal / (100 * harga) + '.');
            lot = nominal / (100 * harga);
        } else if (lot && nominal && !harga && nominal % (100 * lot) === 0) {
            harga = nominal / (100 * lot);
        } else if (lot && harga && nominal && lot * 100 * harga !== nominal) {
            catatan.push('Lot × 100 × harga nggak sama dengan nominal di screenshot (Rp ' + ribuanSs_(nominal) + '). Cek lagi ya.');
        }
    }

    // Biaya: yang berlabel, kalau nggak ada cari yang nominal ± biaya = total / net
    let fee = (pertama('fee') || {}).nilai || 0;
    if (!fee && nominal) {
        const dipakai = terbaik ? [terbaik.lot, terbaik.harga, terbaik.nominal] : [];
        const f = nums.find((n) => dipakai.indexOf(n) < 0 && n.nilai < nominal * 0.02 &&
            nums.some((t) => t !== n && (t.nilai === nominal + n.nilai || t.nilai === nominal - n.nilai)));
        if (f) fee = f.nilai;
    }
    return { lot: lot || 0, harga: harga || 0, nominal: nominal || 0, fee: fee };
}

function sheetSahamTransaksi_() {
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.SAHAMTRANSAKSI.name);
    if (!sh) throw new Error('Sheet SahamTransaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    ['tanggal', 'tahun', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'total harga dalam lot', 'ppn', 'wd','user']
        .forEach((k) => {
        if (h.indexOf(k) < 0) {
        throw new Error('Kolom "' + k + '" belum ada di sheet SahamTransaksi. Jalankan setupSpreadsheet() dulu dari editor.');
        }
    })
    return {sh, h, rows};
}

function sheetJenisTransaksi_() {
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MASTERJENISTRANSAKSI.name);
    if(!sh) throw new Error('Sheet MasterJenisTransaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    ['jenis id', 'jenis', 'keterangan', 'arah'].forEach((k) => {
        if (h.indexOf(k) < 0) {
        throw new Error('Kolom "' + k + '" belum ada di sheet MasterJenisTransaksi. Jalankan setupSpreadsheet() dulu dari editor.');
        }
    })
    return {sh, h, rows};
}

function sheetJenisSaham_() {
    const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.MASTERJENISSAHAMTRANSAKSI.name);
    if (!sh) throw new Error('Sheet Master Jenis Saham belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    ['jenis saham id', 'jenis saham', 'keterangan'].forEach((k) => {
        if (h.indexOf(k) < 0) {
        throw new Error('Kolom "' + k + '" belum ada di sheet Master Jenis Saham. Jalankan setupSpreadsheet() dulu dari editor.');
        }
    })
    return {sh, h, rows};
}
