/**
 * reksadana-screenshot.parser.js — baca teks OCR screenshot detail pembelian / penjualan dari aplikasi reksadana.
 * Murni: cuma ngolah teks, nggak nyentuh sheet / Drive.
 */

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

const ReksadanaScreenshotParser = {
  /**
   * Baca teks OCR screenshot reksadana. Dipisah dari ReksadanaService.bacaScreenshot biar gampang dites.
   * master = ReksadanaService.master(), namaPortfolio = portfolio milik user, portfolioDipilih = yang lagi dibuka.
   * Balikin { jenisTransaksi, arah, jenisReksadana, produkReksadana, produkTeks, produkDiMaster,
   *           jumlahUang, nav, jumlahUnit, tanggal, keuntunganAplikasi, cocok, catatan: [] }
   */
  bacaTeks(teks, master, namaPortfolio, portfolioDipilih) {
    const baris = String(teks).split(/\r?\n/)
      .map((s) => s.replace(/\b[Oo](\d)(?=\s+[A-Za-z]{3,}\s+\d{4})/g, '0$1').replace(/\s+/g, ' ').trim()) // "O1 Okt 2026" → "01 Okt 2026"
      .filter(Boolean);
    const gaya = ReksadanaScreenshotParser.gayaAngka(teks);
    const catatan = [];
    const hasil = {
      jenisTransaksi: '', arah: '', jenisReksadana: '', produkReksadana: '', produkTeks: '', produkDiMaster: false,
      jumlahUang: 0, nav: 0, jumlahUnit: 0, tanggal: '', keuntunganAplikasi: null, cocok: false, navDihitung: false, catatan: catatan
    };

    // --- Angka (uang, NAV, unit, keuntungan) ---
    const nilai = ReksadanaScreenshotParser.nilai(baris, gaya);
    if (nilai.uang > 0) hasil.jumlahUang = Math.round(nilai.uang);
    if (nilai.nav > 0) hasil.nav = Util.bulatkan(nilai.nav, DESIMAL_REKSADANA);
    if (nilai.unit > 0) hasil.jumlahUnit = Util.bulatkan(nilai.unit, DESIMAL_REKSADANA);
    if (nilai.untung !== undefined) hasil.keuntunganAplikasi = Math.round(nilai.untung);

    // Cek silang: unit × NAV harusnya ≈ jumlah uang (beda dikit wajar, ada biaya / pembulatan)
    const u = hasil.jumlahUang, n = hasil.nav, j = hasil.jumlahUnit;
    if (u && n && j) {
      hasil.cocok = ReksadanaScreenshotParser.cocokUnitNav(u, n, j);
      if (!hasil.cocok) catatan.push('Jumlah uang, NAV, sama unit-nya nggak nyambung (unit × NAV ≠ uang). Cek lagi angkanya.');
    } else if (u && n && !j) {
      hasil.jumlahUnit = Util.bulatkan(u / n, DESIMAL_REKSADANA); // unit nggak kebaca → dihitung
    } else if (!u && n && j) {
      hasil.jumlahUang = Math.round(j * n); // uang nggak kebaca → dihitung
    } else if (u && j && !n) {
      // NAV nggak ada di screenshot (ada aplikasi yang cuma nampilin jumlah & unit) → dihitung
      hasil.nav = Util.bulatkan(u / j, DESIMAL_REKSADANA);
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
    const judulAtauLabel = (x) => !x || /detail|transaksi reksa|^\W*</i.test(x) || ReksadanaScreenshotParser.label(x) || TeksUtil.tanggalDiBaris(x).length > 0;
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
    hasil.tanggal = ReksadanaScreenshotParser.tanggalDekatLabel(baris, RD_SS_TGL_NAV) || ReksadanaScreenshotParser.tanggalDekatLabel(baris, RD_SS_SELESAI) ||
      ReksadanaScreenshotParser.tanggalDekatLabel(baris, RD_SS_DIBUAT);
    if (!hasil.tanggal) {
      const semua = [];
      baris.forEach((s, i) => {
        if (/estimasi/i.test(s)) return;
        const sebelum = baris[i - 1] || '';
        if (/estimasi/i.test(sebelum) && !TeksUtil.tanggalDiBaris(sebelum).length) return; // label estimasi di baris atasnya
        TeksUtil.tanggalDiBaris(s).forEach((t) => semua.push(t));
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
  },

  /**
   * Ambil uang, NAV, unit, keuntungan dari baris-baris OCR. Bentuk teks OCR bisa macem-macem:
   *   - satu baris:      "NAV Rp5,339.5638"
   *   - selang-seling:   "NAV" / "Rp5,339.5638" / "Jumlah Unit" / "936.4061"
   *   - kolom kepisah:   "Jumlah Investasi" / "NAV" / "Jumlah Unit" / "Rp5,000,000" / "Rp5,339.5638" / "936.4061"
   * Caranya: label yang belum dapet nilai masuk antrean, baris angka berikutnya ngisi antrean itu berurutan.
   * Abis itu dicek silang: kalau unit × NAV ≠ uang, semua angka di teks dicoba dikombinasiin sampai ketemu yang cocok.
   * Unit × NAV = NAV × unit, jadi buat bedain keduanya dipakai cirinya: uang & NAV pakai "Rp", unit nggak (kadang ada kata "Unit").
   */
  nilai(baris, gaya) {
    const nilai = {};
    const antre = [];
    const kandidat = []; // semua angka di baris-baris angka (buat cek silang): { n, rp, kataUnit }
    const ciri = (teks, n) => ({ n: n, rp: /rp\.?\s*\d|[+\-−]\s*rp/i.test(teks), kataUnit: /\d\s*unit\b/i.test(teks) });
    baris.forEach((s) => {
      if (/^\D{0,3}\d{1,2}[.:]\d{2}\b/.test(s) && !/rp/i.test(s)) return;   // jam di status bar HP, mis. "17.25"
      if (TeksUtil.tanggalDiBaris(s).length) return;                     // baris tanggal
      if (/\bno\.? ?order\b/i.test(s)) return;

      const l = RD_SS_LABEL.find((x) => x.re.test(s));
      if (l) {
        const m = s.match(l.re);
        const sisa = s.slice(m.index + m[0].length);
        const n = ReksadanaScreenshotParser.angkaPertama(sisa, gaya);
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
      const n = ReksadanaScreenshotParser.angkaPertama(s, gaya);
      if (n === null) return;
      const c = ciri(s, n);
      if (n >= 1e9 && Number.isInteger(n) && !c.rp) return; // nomor rekening / nomor transaksi, bukan angka transaksi
      kandidat.push(c);
      if (antre.length) nilai[antre.shift()] = n;
    });

    // Cek silang. Udah cocok → selesai. Belum → cari kombinasi yang cocok, utamain yang sama kayak hasil label.
    if (!ReksadanaScreenshotParser.cocokUnitNav(nilai.uang, nilai.nav, nilai.unit)) {
      const k = kandidat.filter((x) => x.n > 0);
      let terbaik = null;
      let skorTerbaik = -1;
      for (let a = 0; a < k.length; a++) {
        for (let b = 0; b < k.length; b++) {
          for (let c = 0; c < k.length; c++) {
            if (a === b || b === c || a === c) continue;
            const uang = k[a], nav = k[b], unit = k[c];
            if (uang.n < 1000 || nav.n < 10 || !ReksadanaScreenshotParser.cocokUnitNav(uang.n, nav.n, unit.n)) continue;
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
  },

  cocokUnitNav(uang, nav, unit) {
    return uang > 0 && nav > 0 && unit > 0 && Math.abs(unit * nav - uang) <= Math.max(uang * 0.01, 1);
  },

  /**
   * Tanggal punya label tertentu: di baris labelnya (di belakang label), atau di 1-2 baris bawahnya.
   * Label di kolom kanan ("Unit Diterima NAV Diterima" / "14 Nov 2025 15 Nov 2025") → ambil tanggal ke-2.
   */
  tanggalDekatLabel(baris, re) {
    const i = baris.findIndex((s) => re.test(s) && !/estimasi/i.test(s));
    if (i < 0) return '';
    const m = baris[i].match(re);
    const diBelakang = TeksUtil.tanggalDiBaris(baris[i].slice(m.index));
    if (diBelakang.length) return diBelakang[0];
    const urutan = (baris[i].slice(0, m.index).match(/\bditerima\b/gi) || []).length; // label ke berapa di baris itu
    for (let k = i + 1; k <= i + 2 && k < baris.length; k++) {
      if (re.test(baris[k]) || /estimasi/i.test(baris[k])) break;
      const t = TeksUtil.tanggalDiBaris(baris[k]);
      if (t.length) return t[Math.min(urutan, t.length - 1)];
    }
    return '';
  },

  /** Baris diawali / berisi label yang dikenal? */
  label(s) {
    return RD_SS_LABEL.some((l) => l.re.test(s)) || RD_SS_SELESAI.test(s) || /\bno\.? ?order\b/i.test(s);
  },

  /**
   * Format angka di screenshot: 'en' (12,197.8397 — kayak Bibit) atau 'id' (12.197,8397). '' = nggak jelas.
   * Ditentuin dari seluruh teks biar "Rp447,697" nggak salah kebaca jadi 447,697 (desimal).
   */
  gayaAngka(teks) {
    const s = String(teks);
    const en = (s.match(/\d,\d{3}\.\d/g) || []).length + (s.match(/\d{1,3}(?:,\d{3}){2,}(?![\d,])/g) || []).length;
    const id = (s.match(/\d\.\d{3},\d/g) || []).length + (s.match(/\d{1,3}(?:\.\d{3}){2,}(?![\d.])/g) || []).length;
    if (en > id) return 'en';
    if (id > en) return 'id';
    return '';
  },

  /** Angka pertama di teks (boleh pakai Rp, +/−). Nggak ada → null. */
  angkaPertama(s, gaya) {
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
      n = TeksUtil.angkaDesimalDariSel(angka);
    }
    if (!Number.isFinite(n)) return null;
    return m[1] === '-' || m[1] === '−' ? -n : n;
  },
};
