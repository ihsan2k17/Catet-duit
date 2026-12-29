/**
 * util.js — fungsi kecil yang dipakai di banyak modul. Murni (nggak baca / nulis sheet).
 */
const Util = {
  isAktif(v) {
    return v === true || ['true', 'ya', 'yes', 'aktif', '1'].includes(String(v).trim().toLowerCase());
  },

  isTanggal(v) {
    return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime());
  },

  /**
   * Teks dari user sebelum ditulis ke sheet: dipotong, dan kalau diawali = + - @
   * dikasih ' di depan biar nggak dianggap rumus (cegah formula injection).
   */
  teksAman(s, maks) {
    s = String(s === null || s === undefined ? '' : s).trim().slice(0, maks || 200);
    return /^[=+\-@]/.test(s) ? "'" + s : s;
  },

  /** ID pendek buat baris baru (transaksi, portfolio, master). */
  idBaru() {
    return Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  },

  bulatkan(n, desimal) {
    const f = Math.pow(10, desimal);
    return Math.round(n * f) / f;
  },

  /** Menit → detik buat CacheService (batasnya 1 detik s/d 6 jam). */
  detikCache(menit) {
    return Math.max(1, Math.min(21600, Math.round(menit * 60)));
  },

  hex(bytes) {
    return bytes.map((b) => ((b & 0xff) + 0x100).toString(16).slice(1)).join('');
  },

  /**
   * Bikin fungsi ambil(baris, 'nama kolom') buat header h (h = baris header, udah huruf kecil).
   * Kolom yang nggak ada → ''. Pakainya: const ambil = Util.pembacaKolom(h); ambil(b, 'tanggal')
   */
  pembacaKolom(h) {
    return function (baris, nama) {
      const posisi = h.indexOf(String(nama).toLowerCase());
      if (posisi < 0) return '';
      return baris[posisi];
    };
  },

  /** Object { 'nama kolom': nilai } → array 1 baris sesuai urutan header. Kolom yang nggak ada di sheet dilewat. */
  barisDariIsi(h, isi) {
    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => {
      if (h.indexOf(k) >= 0) baris[h.indexOf(k)] = isi[k];
    });
    return baris;
  },

  /** 1 → A, 27 → AA */
  kolomHuruf(n) {
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  },

  /**
   * Jalanin fungsi sambil ngunci script (biar 2 orang nyimpen barengan nggak tabrakan).
   * Sama kayak: lock.waitLock(ms); try { ... } finally { lock.releaseLock(); }
   */
  denganKunci(ms, fungsi) {
    const lock = LockService.getScriptLock();
    lock.waitLock(ms);
    try {
      return fungsi();
    } finally {
      lock.releaseLock();
    }
  },
};
