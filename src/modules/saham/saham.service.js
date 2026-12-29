/**
 * saham.service.js — halaman Saham: riwayat transaksi, tambah record, upload Excel, baca screenshot order.
 */

const BATAS_UPLOAD_SAHAM = 500; // maksimal baris sekali upload file
// Kolom file upload (= kolom template di halaman Saham). Tahun, total, user dihitung otomatis.
const KOLOM_UPLOAD_SAHAM = ['tanggal', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'ppn'];

const SahamService = {
  /**
   * Isi sheet Master Jenis Transaksi.
   * jenisTransaksi()            → semua jenis (dipakai halaman Saham buat tanda +/−)
   * jenisTransaksi('Pembelian') → cuma jenis itu
   */
  jenisTransaksi(jenis) {
    const { h, rows } = DataMasterRepository.tabelJenisTransaksi();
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
  },

  /**
   * Isi sheet Master Jenis Saham.
   * kodeSaham()       → semua kode saham (buat saran di form)
   * kodeSaham('bbca') → kode itu aja. Ejaan yang persis sama didahulukan,
   *                                kalau nggak ada baru dicocokin tanpa peduli huruf besar/kecil.
   */
  kodeSaham(kode) {
    const { h, rows } = DataMasterRepository.tabelJenisSaham();
    const kol = (nama) => h.indexOf(nama);
    const data = rows.slice(1)
      .filter((r) => String(r[kol('jenis saham')]).trim() !== '')
      .map((r) => ({
        jenisSahamId: String(r[kol('jenis saham id')]),
        jenisSaham: String(r[kol('jenis saham')]).trim(),
        keterangan: String(r[kol('keterangan')]).trim()
      }));
    return String(kode || '').trim() ? SahamService.cariSaham(data, kode) : data;
  },

  /** Riwayat transaksi saham milik user, terbaru di atas. */
  riwayat(user) {
    const username = String(user.email).trim().toLowerCase();
    const { h, rows } = SahamRepository.tabel();
    const kol = (nama) => h.indexOf(nama);
    const number = (v) => Number(v) || 0;
    const kursRupiah = (v) => number(v).toLocaleString('id-ID', { style: 'currency', currency: 'IDR' });
    const dateFormat = (v) => (Util.isTanggal(v) ? Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd') : '');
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
  },

  /**
   * Simpan 1 transaksi saham baru (dari modal "Tambah record").
   * data: { tanggal: 'yyyy-MM-dd', jenis, rekeningDanaNasabah, jenisSaham, satuanLot, hargaPerLembar, ppn?, wd? }
   */
  simpan(user, data) {
    const username = String(user.email).trim().toLowerCase();
    data = data || {};
    const isi = SahamService.validasi(data, SahamService.jenisTransaksi(), SahamService.kodeSaham(), username);

    Util.denganKunci(10000, () => SahamRepository.tambah(isi));
    // Diisi dari screenshot (ada bacaId)? Catat tebakan vs yang disimpen ke Log Baca Saham (modules/belajar)
    if (data.bacaId) {
      BelajarSahamService.catatHasilBaca(user, data.bacaId, {
        jenisSaham: isi['jenis saham'],
        jenis: isi['jenis'],
        tanggal: Utilities.formatDate(isi['tanggal'], CONFIG.TIMEZONE, 'yyyy-MM-dd'),
        satuanLot: isi['satuan lot'],
        hargaPerLembar: isi['harga per lembar'],
        ppn: isi['ppn']
      });
    }
    return { ok: true, pesan: 'Transaksi saham tersimpan.' };
  },

  /**
   * Upload banyak transaksi dari file Excel (template dari halaman Saham).
   * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
   *
   * Alurnya:
   *  1. File Excel disimpen sementara di Drive pemilik script & diubah jadi Google Sheet biar bisa dibaca.
   *  2. Isinya dibaca, file sementara LANGSUNG DIHAPUS permanen (walaupun di tengah jalan error).
   *  3. Tiap baris dicek pakai SahamService.validasi (sama kayak "Tambah record"), di-looping.
   *  4. Baris yang bener disimpen sekaligus, yang salah dilewatin.
   * Balikin hasil per baris (Berhasil / Gagal + alasannya) buat dibikin file hasil di browser.
   */
  upload(user, file) {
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
    if (!DriveRepository.aktif()) {
      return { ok: false, pesan: 'Upload Excel butuh Drive API. Cek appsscript.json, clasp push, terus kasih izin di editor.' };
    }

    const tipe = /\.xls$/i.test(nama) ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const { nilai, zonaWaktu } = DriveRepository.bacaExcel(Utilities.newBlob(bytes, tipe, nama));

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
    const daftarJenis = SahamService.jenisTransaksi();
    const daftarSaham = SahamService.kodeSaham();

    const hasil = [];
    const siapSimpan = [];
    barisData.forEach(({ baris, sel }) => {
      const ambil = (k) => (kolom[k] < 0 || sel[kolom[k]] === undefined ? '' : sel[kolom[k]]);
      const teksJenis = String(ambil('jenis')).trim();
      const jenisMaster = daftarJenis.find((j) => j.jenis.toLowerCase() === teksJenis.toLowerCase());
      const tanggal = TeksUtil.tanggalDariSel(ambil('tanggal'), zonaWaktu);
      const data = {
        tanggal: tanggal,
        jenis: jenisMaster ? jenisMaster.jenis : teksJenis,
        rekeningDanaNasabah: String(ambil('rekening dana nasabah')).trim(),
        jenisSaham: String(ambil('jenis saham')).trim(),
        satuanLot: TeksUtil.angkaDariSel(ambil('satuan lot')),
        hargaPerLembar: TeksUtil.angkaDariSel(ambil('harga per lembar')),
        ppn: TeksUtil.angkaDariSel(ambil('ppn'))
      };
      // Yang ditulis balik ke file hasil: isi yang udah dirapihin, atau teks aslinya kalau nggak kebaca
      const tampil = {
        baris: baris,
        tanggal: tanggal || String(ambil('tanggal')).trim(),
        jenis: data.jenis,
        rekeningDanaNasabah: data.rekeningDanaNasabah,
        jenisSaham: (SahamService.cariSaham(daftarSaham, data.jenisSaham)[0] || {}).jenisSaham || data.jenisSaham.toUpperCase(),
        satuanLot: Number.isFinite(data.satuanLot) ? data.satuanLot : String(ambil('satuan lot')),
        hargaPerLembar: Number.isFinite(data.hargaPerLembar) ? data.hargaPerLembar : String(ambil('harga per lembar')),
        ppn: Number.isFinite(data.ppn) ? data.ppn : String(ambil('ppn'))
      };
      try {
        if (!tanggal) throw new Error(String(ambil('tanggal')).trim() ? 'Tanggal "' + String(ambil('tanggal')).trim() + '" nggak kebaca.' : 'Tanggal kosong.');
        siapSimpan.push(SahamService.validasi(data, daftarJenis, daftarSaham, username));
        hasil.push(Object.assign(tampil, { status: 'Berhasil', keterangan: '' }));
      } catch (e) {
        hasil.push(Object.assign(tampil, { status: 'Gagal', keterangan: e.message }));
      }
    });

    if (siapSimpan.length) {
      Util.denganKunci(20000, () => SahamRepository.tambahBanyak(siapSimpan));
    }

    const gagal = hasil.length - siapSimpan.length;
    return {
      ok: true,
      berhasil: siapSimpan.length,
      gagal: gagal,
      hasil: hasil,
      pesan: siapSimpan.length + ' transaksi berhasil masuk' + (gagal ? ', ' + gagal + ' gagal.' : '.')
    };
  },

  /**
   * Cek 1 transaksi + hitung kolom otomatis. Dipakai simpan & upload.
   * daftarJenis = SahamService.jenisTransaksi(), daftarSaham = SahamService.kodeSaham().
   * Balikin object { 'nama kolom': nilai }. Kalau ada yang salah → throw Error dengan pesannya.
   */
  validasi(data, daftarJenis, daftarSaham, username) {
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
    const sahamCocok = SahamService.cariSaham(daftarSaham, kodeSaham);
    if (!sahamCocok.length) throw new Error('Kode saham "' + kodeSaham.toUpperCase() + '" nggak ada di sheet Master Jenis Saham.');

    const rekeningDanaNasabah = Util.teksAman(data.rekeningDanaNasabah, 100);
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
  },

  /** Cari kode saham di daftar master: ejaan persis didahulukan, kalau nggak ada baru tanpa peduli huruf besar/kecil. */
  cariSaham(daftarSaham, kode) {
    const cari = String(kode || '').trim();
    if (!cari) return [];
    const persis = daftarSaham.filter((s) => s.jenisSaham === cari);
    return persis.length ? persis : daftarSaham.filter((s) => s.jenisSaham.toUpperCase() === cari.toUpperCase());
  },

  /**
   * Baca screenshot detail order dari aplikasi sekuritas (yang statusnya udah matched),
   * buat ngisi form "Tambah record". Nggak nyimpen apa-apa: user tetap ngecek & klik Simpan sendiri.
   * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
   * Gambarnya cuma disimpen sebentar di Drive buat di-OCR (DriveRepository.ocr), abis itu langsung dihapus.
   */
  bacaScreenshot(user, file) {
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
    if (!DriveRepository.aktif()) {
      return { ok: false, pesan: 'Baca screenshot butuh Drive API. Cek appsscript.json, clasp push, terus kasih izin di editor.' };
    }

    const teks = DriveRepository.ocr(Utilities.newBlob(bytes, tipe, 'screenshot'));
    if (!teks.trim()) return { ok: false, pesan: 'Nggak ada tulisan yang kebaca. Pastiin screenshot-nya halaman detail order.' };
    const hariIni = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
    // Master gagal kebaca (mis. kolom belum ada)? Tetap baca yang lain, alasannya dikasih tau.
    const galat = [];
    let daftarJenis = [];
    let daftarSaham = [];
    try { daftarJenis = SahamService.jenisTransaksi(); } catch (e) { galat.push('Master Jenis Transaksi belum kebaca: ' + e.message); }
    try { daftarSaham = SahamService.kodeSaham(); } catch (e) { galat.push('Master Jenis Saham belum kebaca: ' + e.message); }
    const hasil = SahamScreenshotParser.bacaTeks(teks, daftarJenis, daftarSaham, hariIni);
    hasil.catatan = galat.concat(hasil.catatan);
    // Simpen tebakan sementara: pas Simpan, dibandingin sama yang beneran disimpen → Log Baca Saham (modules/belajar)
    hasil.bacaId = BelajarSahamService.simpanSementara(user, teks, {
      kode: hasil.kode, jenis: hasil.jenis, tanggal: hasil.tanggal, lot: hasil.lot, harga: hasil.harga, fee: hasil.fee
    });
    // Daftar master terbaru ikut dikirim, biar dropdown di browser bisa disegerin kalau datanya ketinggalan
    return Object.assign({ ok: true, teks: teks.slice(0, 3000), daftarJenis: daftarJenis, daftarSaham: daftarSaham }, hasil);
  },
};
