/**
 * reksadana.service.js — halaman Reksadana Transaksi.
 *
 * Alur halaman:
 *  1. Buka halaman → pilih portfolio dulu (sheet Master Portfolio, tiap user punya sendiri).
 *     Belum punya portfolio → bikin dulu.
 *  2. Portfolio dipilih → kelihatan isi portfolio (unit per produk) + riwayat transaksinya.
 *  3. Tambah record (bisa diisi dari screenshot) / upload Excel → semua masuk ke portfolio yang lagi dipilih.
 *     Hasil baca screenshot dicatat ke Log Baca Reksadana (modules/belajar).
 *
 * Aturan hitungan (per user + portfolio + produk, urut dari tanggal paling lama):
 *  - Jenis yang arah-nya "Masuk" (mis. Pembelian) → unit nambah, modal nambah sebesar jumlah uang.
 *  - Jenis yang arah-nya "Keluar" (mis. Penjualan) → keuntungan = uang jual − (unit dijual × modal rata-rata per unit),
 *    terus unit & modal berkurang. Unit yang dijual nggak boleh lebih dari unit yang dipunya di tanggal itu.
 *  - Kolom keuntungan dihitung ulang tiap ada transaksi baru di produk itu
 *    (jadi transaksi yang tanggalnya mundur ke belakang tetap bener hitungannya).
 */

const BATAS_UPLOAD_REKSADANA = 500; // maksimal baris sekali upload file
// Kolom file Excel upload (= kolom template di halaman). Portfolio = portfolio yang lagi dipilih.
// Tahun, keuntungan, user diisi otomatis. jumlah unit boleh kosong (= jumlah uang ÷ nav).
const KOLOM_UPLOAD_REKSADANA = ['tanggal', 'jenis transaksi', 'jenis reksadana', 'produk reksadana', 'jumlah uang', 'nav', 'jumlah unit'];
const DESIMAL_REKSADANA = 4; // nav & jumlah unit disimpen 4 angka di belakang koma
const SISA_UNIT_NOL = 0.00005; // sisa unit sekecil ini dianggap 0 (sisa pembulatan)

const ReksadanaService = {
  /** Daftar portfolio milik user yang login + jumlah transaksinya. */
  daftarPortfolio(user) {
    const username = ReksadanaService.namaUser(user);
    const daftar = PortfolioRepository.milik(username);

    // Hitung jumlah transaksi per portfolio
    const jumlah = {};
    const trx = ReksadanaRepository.tabel();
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
  },

  /**
   * Tambah portfolio baru, atau ubah (kalau data.portfolioId diisi).
   * data: { portfolioId?, portfolio, keterangan? }
   * Ganti nama → transaksi lama di portfolio itu ikut pindah ke nama baru.
   */
  simpanPortfolio(user, data) {
    const username = ReksadanaService.namaUser(user);
    data = data || {};

    const nama = String(data.portfolio || '').trim().replace(/\s+/g, ' ');
    if (!nama) return { ok: false, pesan: 'Nama portfolio wajib diisi.' };
    if (nama.length > 60) return { ok: false, pesan: 'Nama portfolio maksimal 60 huruf.' };
    if (/^[=+\-@]/.test(nama)) return { ok: false, pesan: 'Nama portfolio nggak boleh diawali tanda = + - @.' };
    const keterangan = Util.teksAman(data.keterangan, 200);
    const id = String(data.portfolioId || '').trim();

    return Util.denganKunci(10000, () => {
      const daftar = PortfolioRepository.milik(username);
      const kembar = daftar.find((p) => p.portfolio.toLowerCase() === nama.toLowerCase() && p.portfolioId !== id);
      if (kembar) return { ok: false, pesan: 'Portfolio "' + kembar.portfolio + '" udah ada.' };

      const pf = PortfolioRepository.tabel();
      const kol = (k) => pf.h.indexOf(k);

      // Portfolio baru
      if (!id) {
        const baru = { 'portfolio id': Util.idBaru(), 'portfolio': nama, 'keterangan': keterangan, 'user': username };
        PortfolioRepository.tambah(pf, baru);
        return {
          ok: true,
          pesan: 'Portfolio "' + nama + '" dibikin.',
          portfolio: { portfolioId: baru['portfolio id'], portfolio: nama, keterangan: keterangan, jumlahTransaksi: 0 }
        };
      }

      // Ubah portfolio yang udah ada
      const lama = daftar.find((p) => p.portfolioId === id);
      if (!lama) return { ok: false, pesan: 'Portfolio nggak ketemu, mungkin udah dihapus.' };
      PortfolioRepository.ubahSel(pf, lama.baris, kol('portfolio'), nama);
      PortfolioRepository.ubahSel(pf, lama.baris, kol('keterangan'), keterangan);

      let pindah = 0;
      if (lama.portfolio !== nama) pindah = ReksadanaRepository.gantiNamaPortfolio(username, lama.portfolio, nama);
      return {
        ok: true,
        pesan: 'Portfolio "' + nama + '" disimpan.' + (pindah ? ' ' + pindah + ' transaksi ikut pindah ke nama baru.' : ''),
        portfolio: { portfolioId: id, portfolio: nama, keterangan: keterangan }
      };
    });
  },

  /** Hapus portfolio. Cuma bisa kalau portfolio itu belum punya transaksi. */
  hapusPortfolio(user, portfolioId) {
    const username = ReksadanaService.namaUser(user);
    const id = String(portfolioId || '').trim();

    return Util.denganKunci(10000, () => {
      const pf = PortfolioRepository.milik(username).find((p) => p.portfolioId === id);
      if (!pf) return { ok: false, pesan: 'Portfolio nggak ketemu, mungkin udah dihapus.' };

      const trx = ReksadanaRepository.tabel();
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
      PortfolioRepository.hapusBaris(pf.baris);
      return { ok: true, pesan: 'Portfolio "' + pf.portfolio + '" dihapus.' };
    });
  },

  /**
   * Isi 1 portfolio: riwayat transaksi (terbaru di atas) + ringkasan per produk.
   * Balikin { portfolio, daftar: [...], ringkasan: [...] }
   */
  isiPortfolio(user, portfolioId) {
    const username = ReksadanaService.namaUser(user);
    const pf = ReksadanaService.cariPortfolio(username, portfolioId);
    const master = ReksadanaService.master(false);
    const trx = ReksadanaRepository.tabel();
    const kol = (nama) => trx.h.indexOf(nama);

    // Semua transaksi portfolio ini, dikelompokin per produk
    const daftar = [];
    const perProduk = {};
    for (let r = 1; r < trx.rows.length; r++) {
      const t = ReksadanaService.item(trx.rows[r], kol, r + 1, master);
      if (!t || t.user !== username || t.portfolio !== pf.portfolio) continue;
      daftar.push(t);
      if (!t.arah) continue; // jenis tanpa arah (mis. Dividen) nggak ngubah unit & modal
      if (!perProduk[t.produkReksadana]) perProduk[t.produkReksadana] = [];
      perProduk[t.produkReksadana].push(t);
    }

    const ringkasan = Object.keys(perProduk).sort().map((produk) => {
      const list = perProduk[produk];
      const hitung = ReksadanaService.hitungProduk(list);
      return {
        produkReksadana: produk,
        jenisReksadana: list[list.length - 1].jenisReksadana,
        unit: Util.bulatkan(hitung.unit, DESIMAL_REKSADANA),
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
  },

  /**
   * Simpan 1 transaksi reksadana (dari modal "Tambah record").
   * data: { portfolioId, tanggal: 'yyyy-MM-dd', jenisTransaksi, jenisReksadana?, produkReksadana, jumlahUang, nav, jumlahUnit? }
   */
  simpan(user, data) {
    const username = ReksadanaService.namaUser(user);
    data = data || {};

    let hasilSimpan;
    let akhir;
    Util.denganKunci(10000, () => {
      const pf = ReksadanaService.cariPortfolio(username, data.portfolioId);
      const master = ReksadanaService.master(true);
      const hasil = ReksadanaService.validasi(data, master, pf.portfolio, username);
      const isi = hasil.isi;
      const trx = ReksadanaRepository.tabel();
      const kol = (nama) => trx.h.indexOf(nama);
      const barisBaru = trx.rows.length + 1; // baris di sheet setelah ditambah

      // Semua transaksi produk ini di portfolio ini + yang baru, terus dihitung ulang
      const list = ReksadanaService.transaksiProduk(trx.rows, kol, master, username, pf.portfolio, isi['produk reksadana']);
      const baru = ReksadanaService.itemDariIsi(isi, hasil.arah, barisBaru);
      list.push(baru);
      const hitung = ReksadanaService.hitungProduk(list);
      if (hitung.kurang) throw new Error(ReksadanaService.pesanUnitKurang(isi['produk reksadana'], hitung.kurang));

      isi['keuntungan'] = hitung.keuntungan[list.length - 1];
      ReksadanaRepository.tambah(trx, isi);
      ReksadanaRepository.tulisKeuntungan(trx.sh, kol, list.slice(0, -1), hitung.keuntungan);

      let pesan = 'Transaksi reksadana tersimpan.';
      if (hasil.arah === 'Keluar') {
        const k = isi['keuntungan'];
        pesan += ' ' + (k >= 0 ? 'Untung ' : 'Rugi ') + ReksadanaService.rupiah(Math.abs(k)) + '.';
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
    });
    // Diisi dari screenshot (ada bacaId)? Catat tebakan vs yang disimpen ke Log Baca Reksadana (modules/belajar)
    if (data.bacaId) BelajarReksadanaService.catatHasilBaca(user, data.bacaId, akhir);
    return hasilSimpan;
  },

  /**
   * Upload banyak transaksi dari file Excel (template dari halaman) ke portfolio yang dipilih.
   * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
   * Alurnya sama kayak upload saham: file disimpen sementara di Drive, dibaca, langsung dihapus,
   * tiap baris dicek, yang bener disimpen sekaligus, yang salah dilewatin. Balikin hasil per baris.
   */
  upload(user, portfolioId, file) {
    const username = ReksadanaService.namaUser(user);
    const pf = ReksadanaService.cariPortfolio(username, portfolioId);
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

    // Baca file (disimpen sementara di Drive, langsung dihapus)
    const tipe = /\.xls$/i.test(nama) ? 'application/vnd.ms-excel' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const excel = DriveRepository.bacaExcel(Utilities.newBlob(bytes, tipe, nama));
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

    return Util.denganKunci(20000, () => {
      const master = ReksadanaService.master(true);
      const trx = ReksadanaRepository.tabel();
      const kol = (k) => trx.h.indexOf(k);
      const perProduk = {}; // produk → daftar transaksi (yang udah ada + yang diterima dari file)
      const ambilList = (produk) => {
        if (!perProduk[produk]) perProduk[produk] = ReksadanaService.transaksiProduk(trx.rows, kol, master, username, pf.portfolio, produk);
        return perProduk[produk];
      };

      const hasil = [];
      const diterima = []; // { isi, item }
      let barisBerikut = trx.rows.length + 1;

      barisData.forEach((b) => {
        const ambil = (k) => (kolom[k] < 0 || b.sel[kolom[k]] === undefined ? '' : b.sel[kolom[k]]);
        const tanggal = TeksUtil.tanggalDariSel(ambil('tanggal'), excel.zonaWaktu);
        const data = {
          tanggal: tanggal,
          jenisTransaksi: String(ambil('jenis transaksi')).trim(),
          jenisReksadana: String(ambil('jenis reksadana')).trim(),
          produkReksadana: String(ambil('produk reksadana')).trim(),
          jumlahUang: TeksUtil.angkaDesimalDariSel(ambil('jumlah uang')),
          nav: TeksUtil.angkaDesimalDariSel(ambil('nav')),
          jumlahUnit: TeksUtil.angkaDesimalDariSel(ambil('jumlah unit'))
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
          const cek = ReksadanaService.validasi(data, master, pf.portfolio, username);
          const list = ambilList(cek.isi['produk reksadana']);
          const item = ReksadanaService.itemDariIsi(cek.isi, cek.arah, barisBerikut);
          const hitung = ReksadanaService.hitungProduk(list.concat([item]));
          if (hitung.kurang) throw new Error(ReksadanaService.pesanUnitKurang(cek.isi['produk reksadana'], hitung.kurang));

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
          const hitung = ReksadanaService.hitungProduk(list);
          list.forEach((item, i) => (item.keuntunganBaru = hitung.keuntungan[i]));
        });
        diterima.forEach((d) => (d.isi['keuntungan'] = d.item.keuntunganBaru));
        ReksadanaRepository.tambahBanyak(trx, diterima.map((d) => d.isi)); // 1x tulis
        Object.keys(perProduk).forEach((produk) => {
          const lama = perProduk[produk].filter((item) => item.baris <= trx.rows.length);
          ReksadanaRepository.tulisKeuntungan(trx.sh, kol, lama, lama.map((item) => item.keuntunganBaru));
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
    });
  },

  /**
   * Baca screenshot detail pembelian / penjualan dari aplikasi reksadana, buat ngisi form "Tambah record".
   * Nggak nyimpen apa-apa: user tetap ngecek & klik Simpan sendiri.
   * file: { nama, tipe, data (base64 tanpa "data:...;base64,") }
   * Gambarnya cuma disimpen sebentar di Drive buat di-OCR (DriveRepository.ocr), abis itu langsung dihapus.
   */
  bacaScreenshot(user, portfolioId, file) {
    const username = ReksadanaService.namaUser(user);
    const pf = ReksadanaService.cariPortfolio(username, portfolioId);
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
    if (!teks.trim()) return { ok: false, pesan: 'Nggak ada tulisan yang kebaca. Pastiin screenshot-nya halaman detail pembelian / penjualan.' };

    const master = ReksadanaService.master(false);
    const namaPortfolio = PortfolioRepository.milik(username).map((p) => p.portfolio);
    const hasil = ReksadanaScreenshotParser.bacaTeks(teks, master, namaPortfolio, pf.portfolio);
    hasil.catatan = master.galat.concat(hasil.catatan);

    // Simpen tebakan sementara: pas Simpan, dibandingin sama yang beneran disimpen → Log Baca Reksadana
    hasil.bacaId = BelajarReksadanaService.simpanSementara(user, teks, {
      jenisTransaksi: hasil.jenisTransaksi,
      produkReksadana: hasil.produkReksadana || hasil.produkTeks,
      tanggal: hasil.tanggal,
      jumlahUang: hasil.jumlahUang,
      nav: hasil.nav,
      jumlahUnit: hasil.jumlahUnit
    });
    // Master terbaru ikut dikirim, biar dropdown di browser bisa disegerin kalau datanya ketinggalan
    return Object.assign({ ok: true, teks: teks.slice(0, 3000), master: master }, hasil);
  },

  /**
   * Baca semua master. ketat = true → sheet yang gagal kebaca langsung throw (dipakai pas simpan).
   * ketat = false → alasannya dikumpulin di galat (dipakai halaman, biar list tetap tampil).
   */
  master(ketat) {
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
      const { h, rows } = DataMasterRepository.tabelJenisTransaksi();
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
      DataMasterRepository.daftarJenisReksadana().forEach((x) => hasil.jenisReksadana.push(x));
    });

    coba('Master Product Reksadana', () => {
      DataMasterRepository.daftarProduk().forEach((x) => hasil.produk.push(x));
    });

    if (ketat) {
      if (!hasil.jenisTransaksi.length) throw new Error('Master Jenis Transaksi belum punya jenis dengan arah Masuk / Keluar.');
      if (!hasil.produk.length) throw new Error('Sheet Master Product Reksadana masih kosong.');
    }
    return hasil;
  },

  cariPortfolio(username, portfolioId) {
    const id = String(portfolioId || '').trim();
    const pf = id ? PortfolioRepository.milik(username).find((p) => p.portfolioId === id) : null;
    if (!pf) throw new Error('Portfolio nggak ketemu, mungkin udah dihapus. Pilih portfolio lagi ya.');
    return pf;
  },

  /**
   * Hitung isi 1 produk, urut dari tanggal paling lama (tanggal sama → urutan baris di sheet).
   * list: [{ tanggal: 'yyyy-MM-dd', baris, arah: 'Masuk'/'Keluar', uang, unit }]
   * Balikin:
   *   unit, modal          → sisa unit & modal setelah semua transaksi
   *   keuntunganTotal      → jumlah keuntungan semua penjualan
   *   keuntungan[i]        → keuntungan transaksi ke-i di list (0 buat yang Masuk)
   *   kurang               → null, atau { tanggal, punya, dijual } kalau ada penjualan yang unit-nya kurang
   */
  hitungProduk(list) {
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
        kurang = { tanggal: t.tanggal, punya: Util.bulatkan(Math.max(unit, 0), DESIMAL_REKSADANA), dijual: t.unit };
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
  },

  pesanUnitKurang(produk, kurang) {
    const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: DESIMAL_REKSADANA });
    return 'Unit ' + produk + ' nggak cukup: per ' + kurang.tanggal + ' cuma punya ' + angka(kurang.punya) +
      ' unit, mau dijual ' + angka(kurang.dijual) + ' unit.';
  },

  namaUser(user) {
    return String(user.email).trim().toLowerCase();
  },

  rupiah(n) {
    return 'Rp ' + Math.round(n).toLocaleString('id-ID');
  },

  /**
   * Cek 1 transaksi + hitung kolom otomatis. Dipakai simpan & upload.
   * Balikin { isi: { 'nama kolom': nilai }, arah: 'Masuk' / 'Keluar' }. Kalau ada yang salah → throw Error.
   */
  validasi(data, master, portfolio, username) {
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
    const unit = Util.bulatkan(unitIsi > 0 ? unitIsi : uang / nav, DESIMAL_REKSADANA);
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
        'nav': Util.bulatkan(nav, DESIMAL_REKSADANA),
        'jumlah unit': unit,
        'keuntungan': 0,
        'user': username
      }
    };
  },

  /** 1 baris sheet Reksadana Transaksi → item buat dihitung / ditampilin. Baris kosong / rusak → null. */
  item(baris, kol, nomorBaris, master) {
    const tgl = baris[kol('tanggal')];
    if (!Util.isTanggal(tgl)) return null;
    const jenis = String(baris[kol('jenis transaksi')]).trim();
    const kosong = baris[kol('keuntungan')] === '' || baris[kol('keuntungan')] === null;
    return {
      baris: nomorBaris,
      tanggal: Utilities.formatDate(tgl, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      jenisTransaksi: jenis,
      arah: ReksadanaService.arahJenis(jenis, master),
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
  },

  /** Transaksi 1 produk di 1 portfolio milik user (yang arah-nya jelas Masuk / Keluar). */
  transaksiProduk(rows, kol, master, username, portfolio, produk) {
    const list = [];
    for (let r = 1; r < rows.length; r++) {
      const t = ReksadanaService.item(rows[r], kol, r + 1, master);
      if (!t || !t.arah || t.user !== username || t.portfolio !== portfolio || t.produkReksadana !== produk) continue;
      list.push(t);
    }
    return list;
  },

  itemDariIsi(isi, arah, nomorBaris) {
    return {
      baris: nomorBaris,
      tanggal: Utilities.formatDate(isi['tanggal'], CONFIG.TIMEZONE, 'yyyy-MM-dd'),
      arah: arah,
      uang: isi['jumlah uang'],
      unit: isi['jumlah unit'],
      keuntungan: 0,
      keuntunganKosong: false
    };
  },

  /** Arah jenis transaksi dari master. Jenis yang nggak ada di master ditebak dari namanya. */
  arahJenis(jenis, master) {
    const j = master.jenisTransaksi.find((x) => x.jenis === jenis);
    if (j) return j.arah;
    if (/beli|pembelian|subscri|top ?up/i.test(jenis)) return 'Masuk';
    if (/jual|penjualan|redemp|redeem/i.test(jenis)) return 'Keluar';
    return '';
  },
};
