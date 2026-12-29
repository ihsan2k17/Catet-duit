/**
 * teks.util.js — baca tanggal & angka dari teks OCR / isi sel Excel. Murni, dipakai modul saham & reksadana.
 */

// Nama bulan (Indonesia & Inggris) → nomor bulan
const NAMA_BULAN = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3,
  apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12
};
const TeksUtil = {
  /** Semua tanggal di 1 baris → ['yyyy-MM-dd', ...]. Yang nggak valid dilewat. */
  tanggalDiBaris(s) {
    const hasil = [];
    const re = /(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})|(\d{1,2})[/-](\d{1,2})[/-](\d{4})|(\d{4})-(\d{1,2})-(\d{1,2})/g;
    let m;
    while ((m = re.exec(s))) {
      let y, b, d;
      if (m[1]) { d = +m[1]; b = NAMA_BULAN[m[2].toLowerCase()]; y = +m[3]; }
      else if (m[4]) { d = +m[4]; b = +m[5]; y = +m[6]; }
      else { y = +m[7]; b = +m[8]; d = +m[9]; }
      if (!b) continue;
      const t = new Date(Date.UTC(y, b - 1, d));
      if (t.getUTCFullYear() !== y || t.getUTCMonth() !== b - 1 || t.getUTCDate() !== d) continue;
      hasil.push(y + '-' + String(b).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
    }
    return hasil;
  },

  /** Isi sel tanggal → 'yyyy-MM-dd'. Bisa tanggal Excel, atau teks '2026-12-17' / '17/12/2026'. Nggak kebaca → '' */
  tanggalDariSel(v, zonaWaktu) {
    if (Util.isTanggal(v)) return Utilities.formatDate(v, zonaWaktu || CONFIG.TIMEZONE, 'yyyy-MM-dd');
    const s = String(v || '').trim().split(/[ T]/)[0];
    let y, m, d, x;
    if ((x = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = [x[1], x[2], x[3]];
    else if ((x = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [d, m, y] = [x[1], x[2], x[3]];
    else return '';
    [y, m, d] = [Number(y), Number(m), Number(d)];
    const t = new Date(Date.UTC(y, m - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  },

  /** Isi sel angka → number. '9000', '9.000', 'Rp 9.000', '9000,00' → 9000. Kosong → 0, ngaco → NaN */
  angkaDariSel(v) {
    if (typeof v === 'number') return v;
    const s = String(v || '').replace(/rp/gi, '').replace(/\s/g, '');
    if (!s) return 0;
    if (!/^-?[\d.,]+$/.test(s)) return NaN;
    const desimal = s.match(/^(.*)[.,](\d{1,2})$/); // 1-2 digit di belakang titik/koma = desimal
    if (desimal) return Number(desimal[1].replace(/[.,]/g, '') + '.' + desimal[2]);
    return Number(s.replace(/[.,]/g, ''));
  },

  /**
   * Isi sel angka yang bisa desimal (nav, unit) → number.
   * Format Indonesia: titik = ribuan, koma = desimal ('1.234,5678' → 1234.5678).
   * Cuma titik: kalau tiap kelompok di belakangnya 3 angka = ribuan ('1.250.000'), selain itu = desimal ('1234.5678').
   * Kosong → 0, ngaco → NaN.
   */
  angkaDesimalDariSel(v) {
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
  },
};
