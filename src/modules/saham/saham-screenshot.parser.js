/**
 * saham-screenshot.parser.js — baca teks OCR screenshot order saham (dari aplikasi sekuritas).
 * Murni: cuma ngolah teks, nggak nyentuh sheet / Drive.
 *
 * Teks hasil OCR bisa keluar dalam 3 bentuk:
 *   - satu baris:     "Price 5,675"
 *   - kolom kepisah:  semua label dulu, baru semua nilai di bawahnya
 *   - selang-seling:  "Price" / "5,675" / "Lot Done" / "11" ...
 * Jadi lot & harga dicari pakai hitungan: lot × 100 × harga = nominal (Amount / Nominal Order),
 * label (Harga, Lot, "Rp", "x Lot") cuma buat nentuin mana lot mana harga.
 */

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

// Kata di screenshot order → jenis di Master Jenis Transaksi.
// Mau nambah kata / jenis lain? Tambahin aja di sini.
const SS_KATA_JENIS = [
  { jenis: 'Pembelian', arah: 'Masuk', kata: ['buy', 'beli', 'order beli', 'pembelian'] },
  { jenis: 'Penjualan', arah: 'Keluar', kata: ['sell', 'jual', 'order jual', 'penjualan'] }
];

const SahamScreenshotParser = {
  /** 6242500 → '6.242.500' */
  ribuan(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  },

  /** { jenis, sisa } kalau baris diawali label yang dikenal, kalau nggak null */
  label(s) {
    const kecil = s.toLowerCase();
    for (const l of SS_LABEL) {
      if (kecil.indexOf(l.label) === 0 && !/[a-z0-9]/.test(kecil.charAt(l.label.length))) {
        return { jenis: l.jenis, sisa: s.slice(l.label.length).replace(/^[\s:=-]+/, '') };
      }
    }
    return null;
  },

  bacaTeks(teks, daftarJenis, daftarSaham, hariIni) {
    const baris = String(teks || '').split(/\r?\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const semua = baris.join('\n');
    const catatan = [];

    // 1. Kode saham
    const kode = SahamScreenshotParser.kode(semua, daftarSaham);

    // 2. Jenis: kata beli / jual yang paling awal muncul di teks (lihat SS_KATA_JENIS)
    const jenisKetemu = SahamScreenshotParser.jenis(semua, daftarJenis);
    const jenis = jenisKetemu.jenis;
    const arah = jenisKetemu.arah;

    // 3. Tanggal: yang di baris berlabel (Waktu / Date) duluan, tanggal "dana diproses pada ..." dilewat
    const kandidatTgl = [];
    baris.forEach((s, i) => {
      const lab = SahamScreenshotParser.label(s);
      const settle = /diproses|selesai|settle|dana\b/i.test(s) || (i > 0 && /diproses|selesai|settle/i.test(baris[i - 1]));
      TeksUtil.tanggalDiBaris(s).forEach((iso) => {
        if (iso <= hariIni) kandidatTgl.push({ iso: iso, berlabel: !!lab && lab.jenis === 'tanggal', settle: settle });
      });
    });
    const tgl = kandidatTgl.find((k) => k.berlabel) || kandidatTgl.find((k) => !k.settle) || null;

    // 4. Angka
    const a = SahamScreenshotParser.angka(baris, catatan);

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
  },

  kode(teks, daftarSaham) {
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
  },

  /**
   * Jenis dari kata yang paling awal muncul di teks (huruf besar/kecil bebas, harus kata utuh).
   * Jadi tulisan "beli dan jual" di bagian bawah screenshot nggak ngaruh, yang dipakai judul / label di atas.
   * Nama jenisnya ngikutin ejaan di Master Jenis Transaksi kalau ada.
   */
  jenis(teks, daftarJenis) {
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
  },

  angka(baris, catatan) {
    // Kumpulin semua angka + petunjuknya
    const nums = [];
    const labelBaris = baris.map((s) => SahamScreenshotParser.label(s));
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
        if (lot) catatan.push('Lot kebaca ' + lot + ', tapi dari nominal Rp ' + SahamScreenshotParser.ribuan(nominal) + ' harusnya ' + nominal / (100 * harga) + '. Dipakai ' + nominal / (100 * harga) + '.');
        lot = nominal / (100 * harga);
      } else if (lot && nominal && !harga && nominal % (100 * lot) === 0) {
        harga = nominal / (100 * lot);
      } else if (lot && harga && nominal && lot * 100 * harga !== nominal) {
        catatan.push('Lot × 100 × harga nggak sama dengan nominal di screenshot (Rp ' + SahamScreenshotParser.ribuan(nominal) + '). Cek lagi ya.');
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
  },
};
