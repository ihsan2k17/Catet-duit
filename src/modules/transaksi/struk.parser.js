/**
 * struk.parser.js — baca teks hasil OCR struk / layar e-wallet / layar m-banking: total, tanggal, toko, tipe,
 * dan tebakan kategori dari aturan (riwayat toko + kata kunci). Murni: nggak baca / nulis sheet.
 * Hasilnya cuma tebakan: halaman ngisi form, user tetap ngecek sebelum simpan.
 */

/* ---------- Layar m-banking (transfer, virtual account, QRIS, top up) ---------- */
// Bentuknya tabel label–isi, dan OCR sering ngacak urutannya (semua label dulu, baru semua isi),
// jadi "isi di baris bawah label" nggak bisa dipercaya. Petunjuk paling jujur justru catatan / berita
// yang lu ketik sendiri: biasanya huruf kecil, sementara tulisan bawaan bank pakai huruf besar.
const STRUK_LAYAR_BANK = /TRANSFER\s*(BERHASIL|KE\b|ANTAR|RUPIAH)|M-?TRANSFER|REKENING\s*TUJUAN|NAMA\s*PENERIMA|BANK\s*TUJUAN|\bBERITA\b|VIRTUAL\s*ACCOUNT|PEMBAYARAN\s*QRIS|TOP\s*UP\b.*\bBERHASIL|NO\.?\s*REFERENSI/;

// Kata bawaan layar bank: kalau calon nama tujuan isinya cuma ini, berarti bukan nama tujuan.
const STRUK_KATA_BANK = ['BCA', 'BNI', 'BRI', 'BSI', 'MANDIRI', 'CIMB', 'SCA', 'PAN', 'IDR', 'REKENING', 'REK', 'TUJUAN',
  'ASAL', 'BANK', 'MERCHANT', 'TERMINAL', 'RRN', 'NAMA', 'PENERIMA', 'PENGIRIM', 'INDONESIAN', 'RUPIAH', 'MATA', 'UANG',
  'JENIS', 'TRANSAKSI', 'NOMINAL', 'BERITA', 'CATATAN', 'SUMBER', 'DANA', 'LOKASI', 'PRODUK', 'VIRTUAL', 'ACCOUNT',
  'DARI', 'TOTAL', 'BAYAR', 'TAGIHAN', 'BIAYA', 'REFERENSI', 'GRUP', 'TAHAPAN', 'FAST', 'TRANSFER', 'BERHASIL'];

const STRUK_GAJI = /\b(PAYROLL|GAJI|SALARY)\b/;

// Baris yang angkanya BUKAN total (uang dibayar, kembalian, diskon, subtotal, dll.)
const STRUK_BUKAN = /SUB\s*-?\s*TOTAL|TOTAL\s*(ITEM|QTY|JML|JUMLAH\s*ITEM|DISK|HEMAT|POTONGAN|PPN|PAJAK|TAX)|DISKON|DISCOUNT|HEMAT|POTONGAN|KEMBALI|CHANGE|CASH|DEBIT|KREDIT|CREDIT|CARD|POIN|POINT|SALDO|DPP|PPN|PAJAK|\bTAX\b|SERVICE|SERVIS|QTY|ITEM|JUMLAH\s *BARANG/;
const STRUK_KUAT = /GRAND\s*TOTAL|TOTAL\s*(BAYAR|BELANJA|TAGIHAN|PEMBAYARAN|AKHIR|HARGA|DIBAYAR)|JUMLAH\s*(BAYAR|TAGIHAN|DIBAYAR)|TOTAL\s*(RP|IDR)/;
// "TO.?AL": OCR kadang ngilangin / salah baca 1 huruf ("TO AL", "TOTAL" jadi "T0TAL")
const STRUK_SEDANG = /\bTOTAL\b|\bT[O0].?AL\b|\bJUMLAH\b|\bTAGIHAN\b|\bAMOUNT\b|\bNET+\b|\bTTL\b/;
// Baris tanggal ("28 Des 2026", "14/12/2026"): angkanya tahun / tanggal, bukan nominal
const STRUK_BARIS_TANGGAL = /\b\d{1,2}[\s\-.\/]*(JAN|FEB|PEB|MAR|APR|MEI|MAY|JUN|JUL|AGU|AGS|AUG|SEP|OKT|OCT|NOV|NOP|DES|DEC)[A-Z]*[\s\-.,\/]*\d{2,4}\b|\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b|\b20\d{2}[\/.\-]\d{1,2}[\/.\-]\d{1,2}\b/;

// Label penerima di layar e-wallet / m-banking: "Bayar Ke  SPinjam", "Penerima  Budi", "Merchant  Kopi X"
const STRUK_LABEL_TOKO = /^(DIBAYAR KE|BAYAR KE|BAYAR DI|PEMBAYARAN KE|PENERIMA|NAMA PENERIMA|NAMA MERCHANT|MERCHANT|NAMA TOKO|TUJUAN|KIRIM KE|TRANSFER KE)\b[\s:]*/i;

// ---------------------------------------------------------------------------
// Tebak kategori
// ---------------------------------------------------------------------------
// Struk nggak nulis kategori, jadi ditebak:
//   1. Riwayat: transaksi lu sebelumnya yang keterangannya toko yang sama -> kategori yang paling sering lu pilih.
//   2. Kata kunci: nama toko / baris atas struk dulu (INDOMARET, SPBU, ...), kalau nggak ada baru isi struknya (NASI, PB1, ...).
// Yang dipilih cuma kategori yang ADA di sheet Kategori. Kalau ragu, dikosongin (user milih sendiri).

// Tiap grup: kata kunci di struk -> pola nama kategori di sheet Kategori (yang pertama cocok yang dipakai).
// Mau nambah kata kunci? Tambahin aja di "kunci" (huruf besar, pisah per kata pakai spasi).
const STRUK_GRUP_KATEGORI = [
  {
    grup: 'makan',
    nama: /MAKAN|MINUM|KULINER|FOOD|JAJAN|KOPI|RESTO|NGOPI/i,
    kunci: ['RESTO', 'RESTORAN', 'RESTAURANT', 'CAFE', 'KAFE', 'COFFEE', 'KOPI', 'BAKERY', 'WARTEG', 'RUMAH MAKAN', 'RM',
      'BAKMI', 'MIE', 'NASI', 'AYAM', 'BEBEK', 'BAKSO', 'SATE', 'SOTO', 'SEBLAK', 'MARTABAK', 'PIZZA', 'BURGER', 'SUSHI',
      'RAMEN', 'LATTE', 'ESPRESSO', 'AMERICANO', 'BOBA', 'DINE IN', 'TAKE AWAY', 'TAKEAWAY', 'PB1', 'PB 1',
      'PAJAK RESTORAN', 'PAJAK RESTO', 'MEJA', 'TABLE', 'PAX', 'KFC', 'MCDONALD', 'MCDONALDS', 'MCD', 'STARBUCKS',
      'HOKBEN', 'HOKA HOKA BENTO', 'SOLARIA', 'RICHEESE', 'JCO', 'BREADTALK', 'CHATIME', 'KENANGAN', 'JANJI JIWA',
      'FORE', 'MIXUE', 'GACOAN', 'YOSHINOYA', 'MARUGAME', 'GOKANA', 'GRABFOOD', 'GOFOOD', 'SHOPEEFOOD'],
  },
  {
    grup: 'transportasi',
    nama: /TRANSPORT|BENSIN|BBM|KENDARAAN|PARKIR|OJEK|MOTOR|MOBIL/i,
    kunci: ['SPBU', 'PERTAMINA', 'SHELL', 'BP', 'VIVO', 'PERTALITE', 'PERTAMAX', 'DEXLITE', 'BIOSOLAR', 'BENSIN', 'BBM',
      'LITER', 'PARKIR', 'PARKING', 'TOL', 'TOLL', 'JASA MARGA', 'GRAB', 'GRABCAR', 'GRABBIKE', 'GOJEK', 'GOCAR', 'GORIDE',
      'GOSEND', 'GO KILAT', 'GOSEND SAME DAY', 'GOSEND INSTANT', 'GRABEXPRESS', 'GRAB EXPRESS', 'GRABEXPRESS SAME DAY', 'GRAB EXPRESS INSTANT', 
      'GRABEXPRESS MULTI CITY', 'GRAB EXPRESS MULTI', 'PO SHANTIKA', 'KAI', 'PO HARYANTO', 'PO ROSALIA INDAH', 'ROSALIA INDAH',
      'INDAH CARGO', 'PO SAN', 'PO SAN EXPRESS', 'PO SAN CARGO', 'PO SAN LOGISTIK', 'PO SAN LOGISTICS', 'PO GUNUNG HARTA',
      'LALA MOVE', 'LALAMOVE', 'SHOPEE EXPRESS', 'SHOPEEEXPRESS', 'JNE', 'J&T', 'JNT', 'POS INDONESIA', 'POS KILAT KHUSUS', 'POS EXPRESS',
      'MAXIM', 'BLUEBIRD', 'BLUE BIRD', 'TAKSI', 'TAXI', 'KRL', 'MRT', 'LRT', 'TRANSJAKARTA', 'DAMRI', 'KERETA', 'BENGKEL'],
  },
  {
    grup: 'belanja',
    nama: /BELANJA|GROCER|KEBUTUHAN|BULANAN|RUMAH TANGGA|SHOPPING|DAPUR/i,
    kunci: ['INDOMARET', 'INDOMARCO', 'ALFAMART', 'ALFAMIDI', 'ALFARIA', 'LAWSON', 'CIRCLE K', 'FAMILYMART', 'FAMILY MART',
      'SUPERINDO', 'SUPER INDO', 'HYPERMART', 'TRANSMART', 'CARREFOUR', 'LOTTE MART', 'LOTTEMART', 'GIANT', 'HERO',
      'RANCH MARKET', 'FARMERS MARKET', 'PAPAYA', 'GRAND LUCKY', 'TIP TOP', 'YOGYA', 'GRIYA', 'RAMAYANA', 'MATAHARI',
      'ACE HARDWARE', 'AZKO', 'INFORMA', 'IKEA', 'MR DIY', 'MINISO', 'UNIQLO', 'SUPERMARKET', 'MINIMARKET', 'SWALAYAN',
      'TOSERBA', 'MART', 'TOKOPEDIA', 'SHOPEE', 'LAZADA', 'BLIBLI', 'O SAVE', 'JD.ID', 'BUKALAPAK', 'E-COMMERCE', 
      'ONLINE SHOP', 'ONLINE STORE', 'ONLINE MARKETPLACE', 'HARI-HARI SWALAYAN', 'HARI HARI SWALAYAN', 'HARI-HARI', 
      'HARI HARI MART', 'HARI-HARI MART', 'HARI HARI SUPERMARKET', 'HARI-HARI SUPERMARKET'],
  },
  {
    grup: 'tagihan',
    nama: /TAGIHAN|LISTRIK|INTERNET|PULSA|BILL|UTILITAS|IURAN|CICILAN|PINJAM|HUTANG|UTANG/i,
    // "TAGIHAN" sengaja nggak dimasukin: restoran juga sering nulis "TOTAL TAGIHAN".
    kunci: ['PLN', 'LISTRIK', 'TOKEN', 'PDAM', 'INDIHOME', 'TELKOM', 'TELKOMSEL', 'BIZNET', 'FIRST MEDIA', 'MYREPUBLIC',
      'ICONNET', 'PULSA', 'PAKET DATA', 'KUOTA', 'BPJS', 'ASURANSI', 'CICILAN', 'ANGSURAN', 'IURAN', 'PPOB', 'IDPEL',
      'ID PELANGGAN', 'SPINJAM', 'SPAYLATER', 'PAYLATER', 'GOPAYLATER', 'KREDIVO', 'AKULAKU', 'INDODANA', 'PINJAMAN'],
  },
  {
    grup: 'hiburan',
    nama: /HIBURAN|ENTERTAIN|REKREASI|LIBURAN|NONTON|GAME/i,
    kunci: ['BIOSKOP', 'CINEMA', 'CINEMAXX', 'XXI', 'CGV', 'CINEPOLIS', 'KARAOKE', 'INUL VIZTA', 'HAPPY PUPPY', 'TIMEZONE',
      'FUNWORLD', 'NETFLIX', 'SPOTIFY', 'STEAM', 'PLAYSTATION', 'KONSER', 'WAHANA', 'DUFAN', 'ANCOL', 'BOWLING',
      'BILIAR', 'BILLIARD', 'EPIC GAMES', 'XBOX', 'NINTENDO', 'GAME STORE', 'GAME CENTER', 'GAME ONLINE', 'GAME OFFLINE'],
  },
  {
    grup: 'kesehatan',
    nama: /SEHAT|KESEHATAN|OBAT|MEDIS|DOKTER|KLINIK/i,
    kunci: ['APOTEK', 'APOTIK', 'FARMASI', 'PHARMACY', 'KIMIA FARMA', 'K24', 'GUARDIAN', 'CENTURY', 'KLINIK', 'CLINIC',
      'RUMAH SAKIT', 'HOSPITAL', 'DOKTER', 'LABORATORIUM', 'PRODIA', 'OBAT', 'NMW', 'NMW KLINIK', 'NMW CLINIC', 'NMW HOSPITAL', 
      'RSUD', 'RSU', 'RSIA', 'RSIA BUNDA', 'RSIA BUNDA MARGONDA'],
  },
];

// Kata umum yang dilewatin pas nyari "nama inti" toko (TOKO MAJU JAYA -> MAJU).
const STRUK_KATA_UMUM = ['PT', 'CV', 'TBK', 'UD', 'TOKO', 'STORE', 'SHOP', 'OUTLET', 'CABANG', 'THE', 'DAN', 'AND',
  'RUMAH', 'MAKAN', 'SAKIT', 'WARUNG', 'KEDAI', 'DEPOT', 'RM', 'CAFE', 'KAFE', 'RESTO', 'RESTORAN', 'RESTAURANT',
  'KOPI', 'COFFEE', 'APOTEK', 'APOTIK', 'SPBU', 'KLINIK', 'BELI', 'BAYAR', 'BELANJA', 'JAJAN'];

const StrukParser = {
  baris(teks) {
    return String(teks || '')
      .split(/\r?\n/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  },

  /** Balikin { jumlah: angka | null, tanggal: 'yyyy-MM-dd' | '', toko: '', tipe: 'Pengeluaran' | 'Pemasukan' } */
  bacaTeks(teks, hariIni) {
    const baris = StrukParser.baris(teks);
    return {
      jumlah: StrukParser.cariTotal(baris),
      tanggal: StrukParser.cariTanggal(baris, hariIni),
      toko: StrukParser.cariToko(baris, StrukParser.layarBank(baris)),
      tipe: StrukParser.tebakTipe(baris),
    };
  },

  layarBank(baris) {
    return STRUK_LAYAR_BANK.test(baris.join('\n').toUpperCase());
  },

  /** Teks isinya cuma kata bawaan bank / potongan 1–2 huruf (logo "BCA" kebaca jadi "CA", "SCA", dll.)? */
  cumaKataBank(s) {
    const kata = String(s || '').toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    return kata.every((k) => k.length <= 2 || STRUK_KATA_BANK.indexOf(k) >= 0 || /BCA/.test(k) || /^[A-Z]{0,2}CA$/.test(k));
  },

  /** Catatan / berita transfer yang diketik user (baris huruf kecil semua). Bukan layar bank → ''. */
  catatanTransfer(baris) {
    if (!StrukParser.layarBank(baris)) return '';
    return baris
      .filter((s) => /[a-z]{3}/.test(s) && !/[A-Z]/.test(s) && !/\bitems?\b/.test(s) && !/^l{3,}/.test(s))
      .map((s) => s.replace(/^[\s:.\-]+/, ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 50);
  },

  /**
   * Teks yang dipakai buat nebak kategori (aturan & model).
   * Layar bank: cuma catatan + nama tujuan. Tulisan template (TRANSFER, REKENING, BERITA, ...) ada di semua
   * layar transfer apa pun kategorinya, jadi kalau ikut dihitung, model ngira "layar BCA = Tagihan".
   */
  teksKategori(teks) {
    const baris = StrukParser.baris(teks);
    if (!StrukParser.layarBank(baris)) return String(teks || '');
    const bagian = [StrukParser.catatanTransfer(baris), StrukParser.cariToko(baris, true)].filter(Boolean);
    return bagian.filter((s, i) => bagian.indexOf(s) === i).join('\n');
  },

  /** "+ Rp" / gaji / dana masuk → Pemasukan. "-Rp" atau nggak ada petunjuk → Pengeluaran. */
  tebakTipe(baris) {
    const atas = baris.map((s) => s.toUpperCase());
    if (atas.some((s) => /^[-–]\s*(RP|IDR)/.test(s))) return 'Pengeluaran';
    if (atas.some((s) => /^\+\s*(RP|IDR)/.test(s))) return 'Pemasukan';
    if (atas.some((s) => STRUK_GAJI.test(s) || /\b(DANA|UANG|TRANSFER) MASUK\b|\bDITERIMA DARI\b/.test(s))) return 'Pemasukan';
    return 'Pengeluaran';
  },

  /** Kategori pemasukan: sekarang cuma gaji (kategori yang namanya GAJI / SALARY / UPAH / PENGHASILAN). */
  tebakKategoriPemasukan(teks, kategori) {
    if (!STRUK_GAJI.test(String(teks || '').toUpperCase())) return { kategori: '', dari: '' };
    const cocok = (kategori || []).filter((k) => /GAJI|SALARY|PAYROLL|UPAH|PENGHASILAN/i.test(k))[0];
    return cocok ? { kategori: cocok, dari: 'kata kunci' } : { kategori: '', dari: '' };
  },

  cariTotal(baris) {
    const atas = baris.map((s) => s.toUpperCase());
    const kandidat = [];
    atas.forEach((s, i) => {
      let skor = STRUK_KUAT.test(s) ? 3 : STRUK_SEDANG.test(s) ? 2 : 0;
      if (!skor) return;
      if (skor === 2 && STRUK_BUKAN.test(s)) return;
      if (skor === 3 && /SUB\s*-?\s*TOTAL/.test(s)) return;

      let nilai = StrukParser.angkaDiBaris(s).pop(); // angka paling kanan di baris itu
      if (nilai === undefined) {
        // Angkanya sering kepisah ke baris bawah, atau OCR misahin kolom label & kolom angka.
        nilai = StrukParser.angkaBarisBawah(atas, i);
        if (nilai === undefined) nilai = StrukParser.angkaKolomTerpisah(atas, i);
      }
      if (nilai !== undefined && nilai > 0) kandidat.push({ skor: skor, i: i, nilai: nilai });
    });

    if (kandidat.length) {
      // Skor paling tinggi, kalau sama ambil yang paling bawah (total akhir setelah diskon)
      kandidat.sort((a, b) => b.skor - a.skor || b.i - a.i);
      return kandidat[0].nilai;
    }

    // Cadangan: angka terbesar yang wajar, di luar baris uang bayar / kembalian / nomor.
    // Angka yang ada "Rp"-nya diutamain: layar e-wallet (ShopeePay, GoPay, dll.) nggak nulis "TOTAL",
    // nominalnya cuma "-Rp125.000", sementara nomor order / transaksi bisa kepotong jadi angka gede.
    let maks = null;
    let maksRp = null;
    atas.forEach((s) => {
      if (/KEMBALI|CHANGE|TUNAI|CASH|BAYAR|NPWP|TELP|PHONE|HP\b|NO\.|NOMOR|KARTU|REF|TRX|ID\b/.test(s)) return;
      if (STRUK_BARIS_TANGGAL.test(s)) return;
      const adaRp = /RP|IDR/.test(s);
      StrukParser.angkaDiBaris(s).forEach((n) => {
        if (n < 100 || n >= 1e9) return;
        if (maks === null || n > maks) maks = n;
        if (adaRp && (maksRp === null || n > maksRp)) maksRp = n;
      });
    });
    return maksRp !== null ? maksRp : maks;
  },

  angkaBarisBawah(atas, i) {
    for (let k = i + 1; k <= i + 2 && k < atas.length; k++) {
      const s = atas[k];
      if (STRUK_KUAT.test(s) || STRUK_SEDANG.test(s) || STRUK_BUKAN.test(s)) return undefined;
      const n = StrukParser.angkaDiBaris(s);
      if (n.length && StrukParser.cumaAngka(s)) return n[n.length - 1];
    }
    return undefined;
  },

  /**
   * OCR kadang ngeluarin kolom label dulu, baru kolom angka:
   *   SUBTOTAL / DISKON / TOTAL / TUNAI / KEMBALI   →   125.000 / 5.000 / 120.000 / 150.000 / 30.000
   * Kalau jumlah label dan jumlah angkanya sama persis, dipasangin sesuai urutan.
   */
  angkaKolomTerpisah(atas, i) {
    // Blok label = baris-baris berurutan yang sama sekali nggak ada angkanya.
    const label = (s) => !/\d/.test(s);
    let a = i;
    while (a > 0 && label(atas[a - 1])) a--;
    let b = i;
    while (b + 1 < atas.length && label(atas[b + 1])) b++;
    const angka = [];
    for (let k = b + 1; k < atas.length && StrukParser.cumaAngka(atas[k]); k++) angka.push(StrukParser.angkaDiBaris(atas[k]).pop());
    return angka.length === b - a + 1 ? angka[i - a] : undefined;
  },

  /** Semua angka rupiah di satu baris: "Rp 125.000", "125,000", "1.250.000,00", "125000". */
  angkaDiBaris(s) {
    const hasil = [];
    String(s)
      .split(/[\s:=]+/)
      .forEach((t) => {
        t = t.replace(/^[-+–](?=RP|IDR)/i, ''); // "-Rp125.000" (uang keluar di e-wallet) → "Rp125.000"
        t = t.replace(/^(RP|IDR)\.?/i, '').replace(/,-$|-$|\)$/, '').replace(/^\(/, '');
        if (!/^\d/.test(t)) return;
        let n = NaN;
        // 1.250.000 / 1,250,000 / 1.250.000,00 (",00" = sen, dibuang)
        if (/^\d{1,3}([.,]\d{3})+([.,]\d{2})?$/.test(t)) n = Number(t.replace(/[.,]\d{2}$/, '').replace(/[.,]/g, ''));
        // 5.432.10000 = "5.432.100,00" yang komanya ilang dibaca OCR
        else if (/^\d{1,3}([.,]\d{3})+00$/.test(t)) n = Number(t.slice(0, -2).replace(/[.,]/g, ''));
        // 125000 / 125000,00
        else if (/^\d{1,9}([.,]\d{2})?$/.test(t)) n = Number(t.replace(/[.,]\d{2}$/, ''));
        if (Number.isFinite(n)) hasil.push(n);
      });
    return hasil;
  },

  cumaAngka(s) {
    return /^[\sRPIDrpid.:,\-()=]*\d[\d\s.,\-()]*$/.test(String(s));
  },

  cariTanggal(baris, hariIni) {
    const BULAN = { JAN: 1, FEB: 2, PEB: 2, MAR: 3, APR: 4, MEI: 5, MAY: 5, JUN: 6, JUL: 7, AGU: 8, AGS: 8, AUG: 8, SEP: 9, OKT: 10, OCT: 10, NOV: 11, NOP: 11, DES: 12, DEC: 12 };
    const sah = (y, m, d) => {
      y = Number(y);
      m = Number(m);
      d = Number(d);
      if (y < 100) y += 2000;
      const t = new Date(Date.UTC(y, m - 1, d));
      if (y < 2000 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
      const iso = t.toISOString().slice(0, 10);
      return iso <= hariIni ? iso : '';
    };
    for (const s of baris) {
      const u = s.toUpperCase();
      let m = u.match(/\b(20\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/);
      let t = m ? sah(m[1], m[2], m[3]) : '';
      if (!t && (m = u.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/))) t = sah(m[3], m[2], m[1]);
      if (!t && (m = u.match(/\b(\d{1,2})[\s\-.]*(JAN|FEB|PEB|MAR|APR|MEI|MAY|JUN|JUL|AGU|AGS|AUG|SEP|OKT|OCT|NOV|NOP|DES|DEC)[A-Z]*[\s\-.,]*(\d{4}|\d{2})\b/))) {
        t = sah(m[3], BULAN[m[2]], m[1]);
      }
      if (t) return t;
    }
    return '';
  },

  /** bank = layar m-banking (StrukParser.layarBank): urutan baris diacak OCR, jadi pakai cara khusus. */
  cariToko(baris, bank) {
    // 0. Layar bank: catatan yang lu ketik → baris gaji → nama produk / toko yang dikenal (SPAYLATER, TOKOPEDIA) → "Top Up X"
    if (bank) {
      const catatan = StrukParser.catatanTransfer(baris);
      if (catatan) return catatan;
      const gaji = baris.filter((s) => STRUK_GAJI.test(s.toUpperCase()))[0];
      if (gaji) return gaji.slice(0, 50);
      const dikenal = baris.filter((s) => StrukParser.kunciTokoDikenal(s))[0];
      if (dikenal) return dikenal.slice(0, 50);
      const topUp = baris.map((s) => s.match(/^TOP\s*UP\s+[A-Za-z][\w-]*/i)).filter(Boolean)[0];
      if (topUp) return topUp[0].slice(0, 50);
    }

    // 1. Layar e-wallet: nama toko ada setelah label "Bayar Ke" dkk. (di baris yang sama atau baris bawahnya)
    //    Layar bank: cuma yang sebaris (baris bawahnya belum tentu isi label itu), dan bukan kata bawaan bank.
    for (let i = 0; i < baris.length; i++) {
      const m = baris[i].match(STRUK_LABEL_TOKO);
      if (!m) continue;
      const kandidat = bank ? [baris[i].slice(m[0].length)] : [baris[i].slice(m[0].length), baris[i + 1] || ''];
      for (const k of kandidat) {
        const bersih = StrukParser.bersihinNamaToko(k);
        if (bank && StrukParser.cumaKataBank(bersih)) continue;
        if ((bersih.match(/[A-Za-z]/g) || []).length >= 3) return bersih.slice(0, 50);
      }
    }

    // Layar bank: baris atasnya logo bank, jadi pakai jenis transaksinya ("Pembayaran QRIS", "Transfer ke BNI")
    if (bank) {
      const jenis = baris
        .filter((s) => /^(PEMBAYARAN|PEMBELIAN|TRANSFER|TOP\s*UP)\s+\S/i.test(s))
        .map((s) => s.replace(/\s*\b(BERHASIL|SUKSES)\b.*$/i, '').trim())
        .filter((s) => /\s/.test(s))[0]; // "Transfer Berhasil" → "Transfer" doang, lewat
      return jenis ? jenis.slice(0, 50) : '';
    }

    // 2. Struk biasa: nama toko ada di baris paling atas.
    for (const s of baris.slice(0, 6)) {
      const huruf = (s.match(/[A-Za-z]/g) || []).length;
      if (huruf < 3 || huruf / s.length < 0.3) continue;
      if (/^(WAKTU|TGL|TANGGAL|JAM|DATE|TIME|NO\b|NO\.)/i.test(s)) continue;
      if (/STRUK|RECEIPT|NOTA|INVOICE|KASIR|CASHIER|TELP|PHONE|NPWP|^JL\b|^JL\.|JALAN|WELCOME|SELAMAT/i.test(s)) continue;
      // Judul layar aplikasi, bukan nama toko: "< Rincian Pembayaran", "Detail Transaksi", "Pembayaran Berhasil"
      if (/^\W*(RINCIAN|DETAIL|BUKTI|RIWAYAT)\b|BERHASIL|SUKSES|SUCCESS/i.test(s)) continue;
      return StrukParser.bersihinNamaToko(s).slice(0, 50);
    }
    return '';
  },

  /**
   * Buang sampah OCR di depan nama: panah "<", ikon yang kebaca jadi 1 huruf ("S SPinjam", "i ) SPinjam").
   * Label yang ikut kebaca (mis. "Bayar Ke") juga dibuang.
   */
  bersihinNamaToko(s) {
    let hasil = String(s || '').trim();
    if (STRUK_LABEL_TOKO.test(hasil)) return '';
    hasil = hasil.replace(/^[^A-Za-z0-9]+/, ''); // simbol di depan
    hasil = hasil.replace(/^[A-Za-z]\W+(?=\w{2})/, ''); // 1 huruf ikon + spasi/simbol
    return hasil.trim();
  },

  hurufBesar(s) {
    return ' ' + String(s || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim() + ' ';
  },

  namaIntiToko(s) {
    const kata = StrukParser.hurufBesar(s).trim().split(' ');
    for (const k of kata) {
      if (k.length >= 3 && /[A-Z]/.test(k) && STRUK_KATA_UMUM.indexOf(k) < 0) return k;
    }
    return '';
  },

  /**
   * teks: hasil OCR, toko: hasil StrukParser.cariToko, kategori: daftar kategori Pengeluaran,
   * riwayat: TransaksiService.milikUser(user). Balikin { kategori, dari: 'riwayat' | 'kata kunci' | '' }.
   */
  tebakKategori(teks, toko, kategori, riwayat) {
    const ada = (kategori || []).map(String);
    if (!ada.length) return { kategori: '', dari: '' };

    // 1. Riwayat toko yang sama
    const inti = StrukParser.namaIntiToko(toko);
    if (inti) {
      const suara = {};
      (riwayat || []).forEach((t) => {
        if (t.tipe !== 'Pengeluaran' || ada.indexOf(t.kategori) < 0) return;
        if (StrukParser.namaIntiToko(t.keterangan) !== inti) return;
        const s = suara[t.kategori] || (suara[t.kategori] = { n: 0, baru: '' });
        s.n++;
        const kapan = t.tanggal + '|' + String(t.urut || 0).padStart(15, '0');
        if (kapan > s.baru) s.baru = kapan;
      });
      const menang = Object.keys(suara).sort((a, b) => suara[b].n - suara[a].n || (suara[b].baru > suara[a].baru ? 1 : -1))[0];
      if (menang) return { kategori: menang, dari: 'riwayat' };
    }

    // 2. Kata kunci, bertahap: nama toko -> kepala struk (baris atas yang bukan barang/harga) -> seluruh isi.
    //    Jadi INDOMARET yang isinya MIE, NASI, AYAM tetap Belanja, bukan Makan.
    const baris = String(teks || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const kepala = baris.slice(0, 8).filter((s) => !/\d[.,]\d{3}(?!\d)/.test(s));
    const grup = StrukParser.pilihGrup(StrukParser.hurufBesar(toko)) ||
      StrukParser.pilihGrup(StrukParser.hurufBesar(kepala.join(' '))) ||
      StrukParser.pilihGrup(StrukParser.hurufBesar(baris.join(' ')));
    if (!grup) return { kategori: '', dari: '' };
    const cocok = ada.filter((k) => grup.nama.test(k))[0];
    return cocok ? { kategori: cocok, dari: 'kata kunci' } : { kategori: '', dari: '' };
  },

  /** Baris yang isinya persis 1 kata kunci toko / produk (SPAYLATER, TOKOPEDIA, PLN) → true. */
  kunciTokoDikenal(s) {
    const besar = StrukParser.hurufBesar(s);
    if (besar.trim().length < 3) return false;
    return STRUK_GRUP_KATEGORI.some((g) => g.kunci.some((k) => StrukParser.hurufBesar(k) === besar));
  },

  /** Grup dengan kata kunci kena paling banyak. Seri = ragu = null. */
  pilihGrup(teksBesar) {
    const skor = STRUK_GRUP_KATEGORI.map((g) => ({
      g: g,
      n: g.kunci.filter((k) => teksBesar.indexOf(StrukParser.hurufBesar(k)) >= 0).length,
    })).sort((a, b) => b.n - a.n);
    if (!skor[0].n || (skor[1] && skor[1].n === skor[0].n)) return null;
    return skor[0].g;
  },
};
