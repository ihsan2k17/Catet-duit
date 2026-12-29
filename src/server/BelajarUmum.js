/**
 * BelajarUmum.js — fungsi umum lapisan "belajar" (hybrid machine learning),
 * dipakai BelajarTransaksi.js (baca struk) & BelajarTransaksiSaham.js (baca screenshot saham).
 *
 * Alurnya sama buat dua-duanya:
 *  1. Pas gambar dibaca, tebakannya disimpen sementara (cache, 6 jam) → dapet "bacaId"   (simpanBacaSementara_)
 *  2. Pas lu klik Simpan, tebakan diambil lagi & dicek punya user itu + sumbernya cocok   (ambilBacaSementara_)
 *  3. Tebakan vs yang beneran disimpen dicatat ke sheet log, maksimal N baris data:
 *     yang paling atas (paling lama) dihapus, sisanya naik. Sheet belum ada → dibikin.  (tulisLogBaca_)
 *  4. Catatan dibaca lagi buat belajar / dirangkum buat laporan              (bacaLog_, ringkasLog_)
 *
 * Data pribadi di teks OCR (nomor HP / kartu / rekening / NIK, NPWP, email) disamarin dulu (samarkanTeks_).
 */

const BELAJAR_UMUM = {
  CACHE_DETIK: 6 * 60 * 60, // hasil baca disimpen sementara 6 jam nunggu disimpen
  TEKS_MAKS: 1500, // panjang teks OCR yang dicatat ke log
};

const emailBelajar_ = (user) => String((user && user.email) || '').trim().toLowerCase();

/** Simpen hasil baca sementara, balikin bacaId ('' kalau gagal, fitur lain tetap jalan). */
function simpanBacaSementara_(user, sumber, teks, tebakan) {
  try {
    const id = Utilities.getUuid();
    const isi = {
      email: emailBelajar_(user),
      sumber: sumber,
      teks: samarkanTeks_(teks, sumber).slice(0, BELAJAR_UMUM.TEKS_MAKS),
      tebakan: tebakan,
    };
    CacheService.getScriptCache().put('baca:' + id, JSON.stringify(isi), BELAJAR_UMUM.CACHE_DETIK);
    return id;
  } catch (e) {
    console.warn('simpanBacaSementara_: ' + e.message);
    return '';
  }
}

/**
 * Ambil hasil baca sementara milik user ini dari sumber tertentu ('struk' / 'saham').
 * null kalau udah lewat 6 jam, id ngaco, bukan punya user ini, atau sumbernya beda.
 */
function ambilBacaSementara_(user, bacaId, sumber) {
  if (!bacaId) return null;
  const kunci = 'baca:' + String(bacaId).slice(0, 80);
  const raw = CacheService.getScriptCache().get(kunci);
  if (!raw) return null;
  const baca = JSON.parse(raw);
  if (baca.email !== emailBelajar_(user) || baca.sumber !== sumber) return null;
  return { kunci: kunci, baca: baca };
}

/**
 * Tulis 1 baris ke sheet log (def = CONFIG.SHEETS.xxx). Kolom dicocokin dari nama header, jadi urutan bebas.
 * Sheet belum ada → dibikin. Baris data lebih dari maks → yang paling atas (paling lama) dihapus, sisanya naik.
 */
function tulisLogBaca_(def, isi, maks) {
  const ss = bukaSpreadsheet_();
  const sh = ss.getSheetByName(def.name) || setupSheet_(ss, def);
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((x) => String(x).trim().toLowerCase());
  const baris = new Array(h.length).fill('');
  Object.keys(isi).forEach((k) => {
    if (h.indexOf(k) >= 0) baris[h.indexOf(k)] = isi[k];
  });
  sh.appendRow(baris);

  const lebih = sh.getLastRow() - 1 - maks;
  if (lebih > 0) sh.deleteRows(2, lebih);
}

/** Field yang tebakannya beda sama yang disimpen. pasangan = [[field tebakan, field hasil akhir], ...] */
function fieldBeda_(pasangan, t, a) {
  const sama = (x, y) => (typeof y === 'number' ? Number(x || 0) === y : String(x || '') === String(y || ''));
  return pasangan.filter(([kt, ka]) => !sama(t[kt], a[ka])).map(([kt]) => kt);
}

/**
 * Samarin data pribadi di teks OCR sebelum dicatat: nomor kartu / rekening / HP / NIK, NPWP, email,
 * nama kasir / penerima. Tanggal & jam dijaga biar nggak ikut ketutup jadi [NOMOR].
 * Nama yang nggak ada labelnya di baris yang sama (struk biasa) belum bisa dikenalin.
 * sumber 'struk' (default): nama di layar m-banking ikut disamarin. Screenshot saham / reksadana nggak,
 * biar nama produk huruf besar ("SUCORINVEST MONEY MARKET") nggak kekira nama orang.
 */
function samarkanTeks_(teks, sumber) {
  const tanggal = [];
  let s = String(teks || '')
    // Tanggal + jam ("28-12-2026 10:04", "2026-12-28 10:04:34"): diumpetin dulu, dibalikin di akhir
    .replace(/\b(?:\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|20\d{2}[\/.\-]\d{1,2}[\/.\-]\d{1,2})(?:[ T]\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?\b/g,
      (m) => '\u0001' + (tanggal.push(m) - 1) + '\u0002')
    // Nama pemilik rekening: "a.n. Nama Orang" / "atas nama ..." (plus baris lanjutannya kalau namanya kepotong)
    .replace(/(\b(?:a\.\s?n\.?|atas nama)\s*)[^\n]*(\n[A-Za-z][A-Za-z .'-]{1,40}(?=\n|$))?/gi, '$1[NAMA]')
    // Nama di belakang label + titik dua / strip: "Cashier: Budi", "Kasir : Ani", "OPERATOR ID-AMBS-BUDI"
    .replace(/(\b(?:KASIR|CASHIER|SHIER|OPERATOR(?:\s*ID)?|PELAYAN|WAITER|SERVER|NAMA\s*PENERIMA|PENERIMA|NAMA\s*PENGIRIM|PENGIRIM)\s*[:\-]\s*)[^\n*]+/gi, '$1[NAMA]')
    .replace(/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, '[NPWP]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]')
    .replace(/(\+62|\b0)8[\d\s-]{7,13}\d/g, '[HP]')
    .replace(/\b(?:\d[ -]?){9,}\d\b/g, '[NOMOR]'); // 10 digit ke atas (nomor rekening BCA 10 digit)
  // Struk ada label kasir tapi isinya kepisah OCR ("Kasir" ... ": Budi Santoso"): baris ": " + 2–5 kata Huruf Kapital Depan
  if (/\b(KASIR|CASHIER|PELAYAN|WAITER)\b/i.test(s)) s = s.replace(/^(\s*:\s*)[A-Z][a-z]+(?: [A-Z][a-z]+){1,4}\s*$/gm, '$1[NAMA]');
  // Layar m-banking (deteksinya di Struk.js, sama kayak yang dipakai baca struk)
  const struk = !sumber || sumber === 'struk';
  if (struk && typeof layarBankStruk_ === 'function' && layarBankStruk_(s.split('\n'))) s = samarkanNamaLayarBank_(s);
  return s.replace(/\u0001(\d+)\u0002/g, (m, i) => tanggal[Number(i)]);
}

// Kata huruf besar di layar m-banking yang BUKAN nama orang (bank, e-wallet, produk, tulisan bawaan)
const KATA_BUKAN_NAMA = ['BCA', 'BNI', 'BRI', 'BSI', 'BTN', 'MANDIRI', 'CIMB', 'NIAGA', 'PERMATA', 'DANAMON', 'OCBC', 'PANIN',
  'MEGA', 'JAGO', 'SEABANK', 'BLU', 'JENIUS', 'BANK', 'GRUP', 'FAST', 'TAHAPAN', 'XPRESI', 'TRANSFER', 'BERHASIL',
  'REKENING', 'TUJUAN', 'IDR', 'RUPIAH', 'DANA', 'OVO', 'GOPAY', 'SHOPEEPAY', 'LINKAJA', 'FLAZZ', 'BRIZZI', 'EMONEY',
  'TAPCASH', 'QRIS', 'PEMBELIAN', 'PEMBAYARAN', 'TAGIHAN', 'TOPUP', 'VIRTUAL', 'ACCOUNT', 'PULSA', 'TOKEN', 'LISTRIK',
  'PAYLATER', 'SPAYLATER', 'SPINJAM', 'KREDIVO', 'AKULAKU', 'TOKOPEDIA', 'SHOPEE', 'LAZADA', 'BLIBLI', 'BUKALAPAK',
  'PLN', 'PDAM', 'BPJS', 'TELKOMSEL', 'INDOSAT', 'INDIHOME', 'GOJEK', 'GRAB', 'TRAVELOKA', 'TIKET', 'PERTAMINA'];

/**
 * Layar m-banking: nama penerima / pengirim muncul sebagai baris huruf besar doang ("BUDI SANTOSO"), sering jauh
 * dari labelnya karena urutan baris diacak OCR. Baris huruf besar 1–4 kata yang bukan nama bank / produk → [NAMA].
 */
function samarkanNamaLayarBank_(teks) {
  const bukan = new Set(KATA_BUKAN_NAMA);
  if (typeof STRUK_GRUP_KATEGORI !== 'undefined') {
    // Kata kunci toko 1 kata di Struk.js (TOKOPEDIA, SPAYLATER) juga bukan nama orang.
    // Yang lebih dari 1 kata dilewat: "ROSALIA INDAH" bikin "INDAH" ikut kebal, padahal nama orang juga.
    STRUK_GRUP_KATEGORI.forEach((g) => g.kunci.forEach((k) => /^[A-Z]+$/.test(k) && bukan.add(k)));
  }
  return teks
    .split('\n')
    .map((baris) => {
      const kata = baris.trim().split(/\s+/);
      if (!/^[A-Z][A-Z .'-]*$/.test(baris.trim()) || kata.length > 4) return baris;
      if (!kata.some((k) => k.replace(/[^A-Z]/g, '').length >= 4)) return baris; // "BCA", "BI FAST", "CA"
      if (kata.some((k) => bukan.has(k.replace(/[^A-Z]/g, '')))) return baris;
      if (kata.some((k) => /BCA|^[A-Z]{0,2}CA$/.test(k))) return baris; // logo BCA kebaca OCR
      return '[NAMA]';
    })
    .join('\n');
}

/**
 * Baris log terakhir (maks n) milik 1 user dari sheet def, paling lama → paling baru:
 * [{ teks, tebakan, akhir, salah }]. saring(baris, kol) opsional. Sheet belum ada → [].
 */
function bacaLog_(def, email, n, saring) {
  const sh = bukaSpreadsheet_().getSheetByName(def.name);
  if (!sh || sh.getLastRow() < 2) return [];
  const kolom = sh.getLastColumn();
  const h = sh.getRange(1, 1, 1, kolom).getValues()[0].map((x) => String(x).trim().toLowerCase());
  const awal = Math.max(2, sh.getLastRow() - n + 1);
  const rows = sh.getRange(awal, 1, sh.getLastRow() - awal + 1, kolom).getValues();
  const kol = (nama) => h.indexOf(nama);
  const json = (s) => {
    try { return JSON.parse(String(s || '{}')); } catch (e) { return {}; }
  };
  return rows
    .filter((r) => String(r[kol('user')]).trim().toLowerCase() === email && (!saring || saring(r, kol)))
    .map((r) => ({
      teks: String(r[kol('teks')] || ''),
      tebakan: json(r[kol('tebakan')]),
      akhir: json(r[kol('hasil akhir')]),
      salah: String(r[kol('field salah')] || ''),
    }));
}

/** Ringkas isi sheet log (rows = getValues, baris 1 header) per user: { email: { total, salah: { field: n } } } */
function ringkasLog_(rows, saring) {
  const h = rows[0].map((x) => String(x).trim().toLowerCase());
  const kol = (nama) => h.indexOf(nama);
  const per = {};
  rows.slice(1).forEach((r) => {
    if (saring && !saring(r, kol)) return;
    const email = String(r[kol('user')]);
    const p = per[email] || (per[email] = { total: 0, salah: {} });
    p.total++;
    String(r[kol('field salah')] || '').split(',').map((x) => x.trim()).filter(Boolean)
      .forEach((f) => (p.salah[f] = (p.salah[f] || 0) + 1));
  });
  return per;
}

/** { total: 20, salah: { lot: 2 } } → '20 dicatat. lot 90% bener' */
function teksRingkasLog_(p) {
  const salah = Object.keys(p.salah).map((f) => f + ' ' + Math.round((1 - p.salah[f] / p.total) * 100) + '% bener').join(', ');
  return p.total + ' dicatat. ' + (salah || 'Semua field selalu bener.');
}
