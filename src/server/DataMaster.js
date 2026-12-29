/**
 * DataMaster.js — halaman Data Master: atur isi sheet master yang dipakai halaman Saham & Reksadana.
 * Tambahin menunya lewat Kelola Menu: key "datamaster".
 *
 * Tab                Sheet                       Dipakai di
 * Kode Saham         Master Jenis Saham          Saham Transaksi (kolom "jenis saham")
 * Jenis Reksadana    Master Jenis Reksadana      Master Product Reksadana + Reksadana Transaksi
 * Produk Reksadana   Master Product Reksadana    Reksadana Transaksi (kolom "produk reksadana")
 * Jenis Transaksi    Master Jenis Transaksi      Saham Transaksi ("jenis") + Reksadana Transaksi ("jenis transaksi")
 *
 * Aturan:
 *  - Semua role yang punya menunya boleh lihat. Tambah / ubah / hapus khusus admin
 *    (master dipakai bareng semua user).
 *  - Nama nggak boleh kembar (huruf besar/kecil dianggap sama).
 *  - Ganti nama → transaksi yang pakai nama lama ikut diganti.
 *  - Hapus ditolak kalau masih dipakai.
 *  - Arah jenis transaksi nggak bisa diganti kalau udah dipakai di Reksadana Transaksi
 *    (hitungan unit & keuntungannya bergantung sama arah).
 */

const KEY_DATA_MASTER = 'datamaster';

// Daftar master. def = fungsi biar CONFIG (Setup.js) kebaca pas dipanggil, bukan pas file dimuat.
const MASTER_DATA = {
    kodeSaham: {
        label: 'Kode saham',
        def: () => CONFIG.SHEETS.MASTERJENISSAHAMTRANSAKSI,
        kolomId: 'jenis saham id',
        kolomNama: 'jenis saham',
        maks: 20,
        dipakai: [{ def: () => CONFIG.SHEETS.SAHAMTRANSAKSI, kolom: 'jenis saham' }]
    },
    jenisReksadana: {
        label: 'Jenis reksadana',
        def: () => CONFIG.SHEETS.MASTERJENISREKSADANATRANSAKSI,
        kolomId: 'jenis reksadana id',
        kolomNama: 'jenis reksadana',
        maks: 60,
        dipakai: [
            { def: () => CONFIG.SHEETS.MASTERPRODUCTREKSADANATRANSAKSI, kolom: 'jenis reksadana', nama: 'produk' },
            { def: () => CONFIG.SHEETS.REKSADANATRANSAKSI, kolom: 'jenis reksadana' }
        ]
    },
    produkReksadana: {
        label: 'Produk reksadana',
        def: () => CONFIG.SHEETS.MASTERPRODUCTREKSADANATRANSAKSI,
        kolomId: 'id',
        kolomNama: 'produk reksadana',
        maks: 120,
        dipakai: [{ def: () => CONFIG.SHEETS.REKSADANATRANSAKSI, kolom: 'produk reksadana' }]
    },
    jenisTransaksi: {
        label: 'Jenis transaksi',
        def: () => CONFIG.SHEETS.MASTERJENISTRANSAKSI,
        kolomId: 'jenis id',
        kolomNama: 'jenis',
        maks: 60,
        dipakai: [
            { def: () => CONFIG.SHEETS.SAHAMTRANSAKSI, kolom: 'jenis' },
            { def: () => CONFIG.SHEETS.REKSADANATRANSAKSI, kolom: 'jenis transaksi', nama: 'reksadana' }
        ]
    }
};

/* ------------------------------ Baca ------------------------------ */

/**
 * Isi semua master + berapa kali tiap isinya dipakai.
 * Balikin { bolehUbah, kodeSaham: [...], jenisReksadana: [...], produkReksadana: [...], jenisTransaksi: [...], galat: { tab: pesan } }
 * Tiap isi: { nama, keterangan, dipakai, ...kolom tambahan (jenisReksadana / arah / produk / dipakaiReksadana) }
 */
function getDataMaster(token) {
    const user = wajibAkses_(token, KEY_DATA_MASTER);
    const hasil = { bolehUbah: user.role === 'admin', galat: {} };

    Object.keys(MASTER_DATA).forEach((kunci) => {
        const m = MASTER_DATA[kunci];
        hasil[kunci] = [];
        try {
            const sh = sheetMaster_(m.def());
            const kol = (k) => sh.h.indexOf(k);
            const jumlah = hitungPemakaianMaster_(m);
            sh.rows.slice(1).forEach((r) => {
                const nama = String(r[kol(m.kolomNama)]).trim();
                if (!nama) return;
                const item = { nama: nama, keterangan: String(r[kol('keterangan')] || '').trim(), dipakai: 0 };
                m.dipakai.forEach((d, i) => {
                    const n = jumlah[i][nama] || 0;
                    item.dipakai += n;
                    if (d.nama === 'produk') item.produk = n;
                    if (d.nama === 'reksadana') item.dipakaiReksadana = n;
                });
                if (kunci === 'produkReksadana') item.jenisReksadana = String(r[kol('jenis reksadana')]).trim();
                if (kunci === 'jenisTransaksi') item.arah = arahRapi_(r[kol('arah')]);
                hasil[kunci].push(item);
            });
        } catch (e) {
            hasil.galat[kunci] = e.message; // sheet belum ada / kolom kurang → tab lain tetap jalan
        }
    });
    return hasil;
}

/* ---------------------------- Tambah / ubah ---------------------------- */

/**
 * Tambah isi master baru, atau ubah (kalau data.namaLama diisi).
 * jenis: 'kodeSaham' | 'jenisReksadana' | 'produkReksadana' | 'jenisTransaksi'
 * data: { namaLama?, nama, keterangan?, jenisReksadana? (produk), arah? (jenis transaksi) }
 */
function simpanDataMaster(token, jenis, data) {
    adminDataMaster_(token);
    const m = MASTER_DATA[jenis];
    if (!m) return { ok: false, pesan: 'Jenis master nggak dikenal.' };
    data = data || {};

    const nama = String(data.nama || '').trim().replace(/\s+/g, ' ');
    if (!nama) return { ok: false, pesan: m.label + ' wajib diisi.' };
    if (nama.length > m.maks) return { ok: false, pesan: m.label + ' maksimal ' + m.maks + ' huruf.' };
    if (/^[=+\-@]/.test(nama)) return { ok: false, pesan: m.label + ' nggak boleh diawali tanda = + - @.' };
    const keterangan = teksAman_(data.keterangan, 200);
    const namaLama = String(data.namaLama || '').trim();

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const sh = sheetMaster_(m.def());
        const kol = (k) => sh.h.indexOf(k);
        const barisKe = (n) => sh.rows.findIndex((r, i) => i > 0 && String(r[kol(m.kolomNama)]).trim() === n);

        // Nama kembar?
        const kembar = sh.rows.find((r, i) => {
            if (i === 0) return false;
            const n = String(r[kol(m.kolomNama)]).trim();
            return n && n.toLowerCase() === nama.toLowerCase() && n !== namaLama;
        });
        if (kembar) return { ok: false, pesan: m.label + ' "' + String(kembar[kol(m.kolomNama)]).trim() + '" udah ada.' };

        // Kolom tambahan
        const isi = { keterangan: keterangan };
        isi[m.kolomNama] = nama;
        if (jenis === 'produkReksadana') {
            const jenisRd = cariNamaMaster_(MASTER_DATA.jenisReksadana, data.jenisReksadana);
            if (!jenisRd) return { ok: false, pesan: 'Jenis reksadana "' + String(data.jenisReksadana || '').trim() + '" nggak ada di Master Jenis Reksadana. Tambahin dulu di tab Jenis Reksadana.' };
            isi['jenis reksadana'] = jenisRd;
        }
        if (jenis === 'jenisTransaksi') {
            const arah = arahRapi_(data.arah);
            if (String(data.arah || '').trim() && !arah) return { ok: false, pesan: 'Arah harus Masuk, Keluar, atau kosong.' };
            isi['arah'] = arah;
        }

        // Tambah baru
        if (!namaLama) {
            isi[m.kolomId] = idBaru_();
            sh.sh.appendRow(barisDariIsi_(sh.h, isi)); // barisDariIsi_ ada di ReksadanaTransaksi.js
            return { ok: true, pesan: m.label + ' "' + nama + '" ditambah.' };
        }

        // Ubah yang udah ada
        const i = barisKe(namaLama);
        if (i < 0) return { ok: false, pesan: m.label + ' "' + namaLama + '" nggak ketemu, mungkin udah diubah orang lain. Muat ulang halaman.' };
        const lama = sh.rows[i];

        if (jenis === 'jenisTransaksi') {
            const arahLama = arahRapi_(lama[kol('arah')]);
            if (arahLama !== isi['arah']) {
                const dipakaiRd = hitungPemakaianMaster_(m)[1][namaLama] || 0;
                if (dipakaiRd) {
                    return { ok: false, pesan: 'Arah "' + namaLama + '" nggak bisa diganti: udah dipakai ' + dipakaiRd + ' transaksi reksadana (hitungan unit & keuntungannya ikut arah).' };
                }
            }
        }

        Object.keys(isi).forEach((k) => {
            if (kol(k) >= 0) sh.sh.getRange(i + 1, kol(k) + 1).setValue(isi[k]);
        });

        // Ganti nama → transaksi / data lain yang pakai nama lama ikut diganti
        let diganti = 0;
        if (namaLama !== nama) {
            m.dipakai.forEach((d) => (diganti += gantiNilaiKolom_(d.def(), d.kolom, namaLama, nama)));
        }
        // Produk pindah jenis → kolom "jenis reksadana" di transaksinya ikut
        if (jenis === 'produkReksadana' && String(lama[kol('jenis reksadana')]).trim() !== isi['jenis reksadana']) {
            gantiJenisProdukDiTransaksi_(nama, isi['jenis reksadana']);
        }

        return {
            ok: true,
            pesan: m.label + ' "' + nama + '" disimpan.' + (diganti ? ' ' + diganti + ' data lain ikut diganti ke nama baru.' : '')
        };
    } finally {
        lock.releaseLock();
    }
}

/* ------------------------------ Hapus ------------------------------ */

/** Hapus isi master. Ditolak kalau masih dipakai. */
function hapusDataMaster(token, jenis, nama) {
    adminDataMaster_(token);
    const m = MASTER_DATA[jenis];
    if (!m) return { ok: false, pesan: 'Jenis master nggak dikenal.' };
    nama = String(nama || '').trim();

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
        const sh = sheetMaster_(m.def());
        const kol = (k) => sh.h.indexOf(k);
        const i = sh.rows.findIndex((r, n) => n > 0 && String(r[kol(m.kolomNama)]).trim() === nama);
        if (i < 0) return { ok: false, pesan: m.label + ' "' + nama + '" nggak ketemu, mungkin udah dihapus.' };

        const jumlah = hitungPemakaianMaster_(m);
        const dipakai = [];
        m.dipakai.forEach((d, n) => {
            if (jumlah[n][nama]) dipakai.push(jumlah[n][nama] + (d.nama === 'produk' ? ' produk' : ' transaksi ' + d.def().name.replace(' Transaksi', '').toLowerCase()));
        });
        if (dipakai.length) {
            return { ok: false, pesan: m.label + ' "' + nama + '" masih dipakai (' + dipakai.join(', ') + '), jadi nggak bisa dihapus.' };
        }

        sh.sh.deleteRow(i + 1);
        return { ok: true, pesan: m.label + ' "' + nama + '" dihapus.' };
    } finally {
        lock.releaseLock();
    }
}

/* ------------------------------ Helper ------------------------------ */

function adminDataMaster_(token) {
    const user = wajibAkses_(token, KEY_DATA_MASTER);
    if (user.role !== 'admin') throw new Error('Cuma admin yang boleh ngubah data master.');
    return user;
}

/** Baca sheet master / transaksi + cek kolomnya lengkap sesuai headers di Setup.js. */
function sheetMaster_(def) {
    const sh = bukaSpreadsheet_().getSheetByName(def.name);
    if (!sh) throw new Error('Sheet ' + def.name + ' belum ada. Jalankan setup dulu (halaman Setup).');
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    def.headers.forEach((k) => {
        if (h.indexOf(k) < 0) throw new Error('Kolom "' + k + '" belum ada di sheet ' + def.name + '. Jalankan setup dulu (halaman Setup).');
    });
    return { sh: sh, h: h, rows: rows };
}

/** Berapa kali tiap nama dipakai, per tempat di m.dipakai: [{ nama: jumlah }, ...]. Sheet belum ada → kosong. */
function hitungPemakaianMaster_(m) {
    return m.dipakai.map((d) => {
        const jumlah = {};
        const sh = bukaSpreadsheet_().getSheetByName(d.def().name);
        if (!sh || sh.getLastRow() < 2) return jumlah;
        const rows = sh.getDataRange().getValues();
        const k = rows[0].map((x) => String(x).trim().toLowerCase()).indexOf(d.kolom);
        if (k < 0) return jumlah;
        for (let r = 1; r < rows.length; r++) {
            const n = String(rows[r][k]).trim();
            if (n) jumlah[n] = (jumlah[n] || 0) + 1;
        }
        return jumlah;
    });
}

/** Ganti semua nilai `lama` jadi `baru` di 1 kolom sheet (1x tulis). Balikin jumlah baris yang diganti. */
function gantiNilaiKolom_(def, kolom, lama, baru) {
    const sh = bukaSpreadsheet_().getSheetByName(def.name);
    if (!sh || sh.getLastRow() < 2) return 0;
    const rows = sh.getDataRange().getValues();
    const k = rows[0].map((x) => String(x).trim().toLowerCase()).indexOf(kolom);
    if (k < 0) return 0;
    let diganti = 0;
    const isi = [];
    for (let r = 1; r < rows.length; r++) {
        let v = rows[r][k];
        if (String(v).trim() === lama) {
            v = baru;
            diganti++;
        }
        isi.push([v]);
    }
    if (diganti) sh.getRange(2, k + 1, isi.length, 1).setValues(isi);
    return diganti;
}

/** Produk ganti jenis → kolom "jenis reksadana" di semua transaksi produk itu ikut. */
function gantiJenisProdukDiTransaksi_(produk, jenisBaru) {
    const def = CONFIG.SHEETS.REKSADANATRANSAKSI;
    const sh = bukaSpreadsheet_().getSheetByName(def.name);
    if (!sh || sh.getLastRow() < 2) return 0;
    const rows = sh.getDataRange().getValues();
    const h = rows[0].map((x) => String(x).trim().toLowerCase());
    const kProduk = h.indexOf('produk reksadana');
    const kJenis = h.indexOf('jenis reksadana');
    if (kProduk < 0 || kJenis < 0) return 0;
    let diganti = 0;
    const isi = [];
    for (let r = 1; r < rows.length; r++) {
        let v = rows[r][kJenis];
        if (String(rows[r][kProduk]).trim() === produk && String(v).trim() !== jenisBaru) {
            v = jenisBaru;
            diganti++;
        }
        isi.push([v]);
    }
    if (diganti) sh.getRange(2, kJenis + 1, isi.length, 1).setValues(isi);
    return diganti;
}

/** Cari nama di master (persis dulu, kalau nggak ada tanpa peduli huruf besar/kecil). Balikin ejaan di master, atau ''. */
function cariNamaMaster_(m, teks) {
    const cari = String(teks || '').trim();
    if (!cari) return '';
    const sh = sheetMaster_(m.def());
    const k = sh.h.indexOf(m.kolomNama);
    const daftar = sh.rows.slice(1).map((r) => String(r[k]).trim()).filter(Boolean);
    if (daftar.indexOf(cari) >= 0) return cari;
    return daftar.find((n) => n.toLowerCase() === cari.toLowerCase()) || '';
}

function arahRapi_(v) {
    const a = String(v || '').trim().toLowerCase();
    if (a === 'masuk') return 'Masuk';
    if (a === 'keluar') return 'Keluar';
    return '';
}
