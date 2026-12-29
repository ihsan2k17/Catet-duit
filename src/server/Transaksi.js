/**
 * Transaksi.js — catat, ubah, hapus transaksi dari halaman web.
 *
 * Tiap transaksi otomatis dikasih Email pemilik (user yang login), ID, dan waktu Dibuat.
 * User cuma bisa ngubah/hapus transaksinya sendiri. Admin bisa semua.
 */

const BATAS_DAFTAR = 150;

/** Data buat ngisi form: kategori per tipe, akun yang pernah dipakai, tanggal hari ini. */
function infoFormTransaksi(token) {
  const user = wajibAkses_(token, 'transaksi');
  const akun = {};
  transaksiUser_(user).forEach((t) => {
    if (t.akun) akun[t.akun] = (akun[t.akun] || 0) + 1;
  });
  return {
    hariIni: Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd'),
    kategori: daftarKategori_(),
    akun: Object.keys(akun)
      .sort((a, b) => akun[b] - akun[a])
      .slice(0, 20),
  };
}

/** 50 transaksi terakhir (tanggal terbaru di atas). */
function ambilTransaksiTerbaru(token) {
  const user = wajibAkses_(token, 'transaksi');
  return transaksiUser_(user)
    .sort((a, b) => (a.tanggal !== b.tanggal ? (a.tanggal < b.tanggal ? 1 : -1) : b.urut - a.urut || b.baris - a.baris))
    .slice(0, BATAS_DAFTAR)
    .map((t) => ({
      id: t.id,
      tanggal: t.tanggal,
      keterangan: t.keterangan,
      kategori: t.kategori,
      tipe: t.tipe,
      jumlah: t.jumlah,
      akun: t.akun,
      catatan: t.catatan,
      bolehUbah: !!t.id && bolehUbah_(user, t.pemilik),
    }));
}

/**
 * Simpan transaksi. Kalau data.id ada → ubah transaksi itu, kalau nggak → transaksi baru.
 * data: { id?, tanggal: 'yyyy-MM-dd', tipe, kategori, jumlah, keterangan?, akun?, catatan? }
 */
function simpanTransaksi(token, data) {
  const user = wajibAkses_(token, 'transaksi');
  data = data || {};
  const v = validasiTransaksi_(data);
  if (v.error) return { ok: false, pesan: v.error };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { sh, h, rows } = sheetTransaksi_();
    const kol = (nama) => h.indexOf(nama);
    const isi = {
      tanggal: v.tanggal,
      keterangan: v.keterangan,
      kategori: v.kategori,
      tipe: v.tipe,
      jumlah: v.jumlah,
      akun: v.akun,
      catatan: v.catatan,
    };

    if (data.id) {
      const r = cariBarisId_(rows, kol('id'), data.id);
      if (r < 0) return { ok: false, pesan: 'Transaksi nggak ketemu, mungkin udah dihapus.' };
      if (!bolehUbah_(user, String(rows[r][kol('email')]).trim().toLowerCase())) {
        return { ok: false, pesan: 'Lu nggak boleh ngubah transaksi ini.' };
      }
      // Cuma kolom isian yang ditulis ulang. Email, ID, Dibuat nggak disentuh.
      Object.keys(isi).forEach((k) => sh.getRange(r + 1, kol(k) + 1).setValue(isi[k]));
      catatHasilBacaTransaksi_(user, data.bacaId, v);
      return { ok: true, pesan: 'Perubahan tersimpan.' };
    }

    const baris = new Array(h.length).fill('');
    Object.keys(isi).forEach((k) => (baris[kol(k)] = isi[k]));
    baris[kol('email')] = teksAman_(user.email, 200);
    baris[kol('id')] = idBaru_();
    baris[kol('dibuat')] = new Date();
    sh.appendRow(baris);
    catatHasilBacaTransaksi_(user, data.bacaId, v);
    return { ok: true, pesan: 'Transaksi tersimpan.' };
  } finally {
    lock.releaseLock();
  }
}

/** Kalau transaksi ini diisi dari baca struk (ada bacaId), catat tebakan vs yang disimpen ke Log Baca (BelajarTransaksi.js). */
function catatHasilBacaTransaksi_(user, bacaId, v) {
  if (!bacaId) return;
  catatHasilBaca_(user, bacaId, {
    jumlah: v.jumlah,
    tanggal: Utilities.formatDate(v.tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd'),
    kategori: v.kategori,
    tipe: v.tipe,
    keterangan: v.keterangan,
  });
}

function hapusTransaksi(token, id) {
  const user = wajibAkses_(token, 'transaksi');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { sh, h, rows } = sheetTransaksi_();
    const r = cariBarisId_(rows, h.indexOf('id'), id);
    if (r < 0) return { ok: false, pesan: 'Transaksi nggak ketemu, mungkin udah dihapus.' };
    if (!bolehUbah_(user, String(rows[r][h.indexOf('email')]).trim().toLowerCase())) {
      return { ok: false, pesan: 'Lu nggak boleh ngehapus transaksi ini.' };
    }
    sh.deleteRow(r + 1);
    return { ok: true, pesan: 'Transaksi dihapus.' };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */

function validasiTransaksi_(d) {
  const teksTgl = String(d.tanggal || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teksTgl)) return { error: 'Tanggal nggak valid.' };
  const tahun = Number(teksTgl.slice(0, 4));
  const tanggal = Utilities.parseDate(teksTgl + ' 12:00', CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
  if (tahun < 2000 || tahun > 2100 || Utilities.formatDate(tanggal, CONFIG.TIMEZONE, 'yyyy-MM-dd') !== teksTgl) {
    return { error: 'Tanggal nggak valid.' };
  }

  const tipe = String(d.tipe || '');
  if (!CONFIG.TIPE.includes(tipe)) return { error: 'Tipe harus Pengeluaran atau Pemasukan.' };

  const kategori = String(d.kategori || '').trim();
  if (!(daftarKategori_()[tipe] || []).includes(kategori)) {
    return { error: 'Kategori "' + kategori + '" nggak ada di daftar ' + tipe.toLowerCase() + '.' };
  }

  const jumlah = Number(d.jumlah);
  if (!Number.isFinite(jumlah) || jumlah <= 0) return { error: 'Jumlah harus lebih dari 0.' };
  if (jumlah > 1e12) return { error: 'Jumlahnya kegedean.' };

  return {
    tanggal: tanggal,
    tipe: tipe,
    kategori: kategori,
    jumlah: Math.round(jumlah),
    keterangan: teksAman_(d.keterangan, 200),
    akun: teksAman_(d.akun, 50),
    catatan: teksAman_(d.catatan, 500),
  };
}

/** { Pengeluaran: [...], Pemasukan: [...] } dari sheet Kategori. */
function daftarKategori_() {
  const hasil = {};
  CONFIG.TIPE.forEach((t) => (hasil[t] = []));
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.KATEGORI.name);
  if (!sh || sh.getLastRow() < 2) return hasil;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2)
    .getValues()
    .forEach(([k, t]) => {
      k = String(k).trim();
      t = String(t).trim();
      if (k && hasil[t] && !hasil[t].includes(k)) hasil[t].push(k);
    });
  return hasil;
}

function sheetTransaksi_() {
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
  if (!sh) throw new Error('Sheet Transaksi belum ada. Jalankan setupSpreadsheet() dulu dari editor.');
  const rows = sh.getDataRange().getValues();
  const h = rows[0].map((x) => String(x).trim().toLowerCase());
  ['tanggal', 'keterangan', 'kategori', 'tipe', 'jumlah', 'akun', 'catatan', 'email', 'id', 'dibuat'].forEach((k) => {
    if (h.indexOf(k) < 0) {
      throw new Error('Kolom "' + k + '" belum ada di sheet Transaksi. Jalankan setupSpreadsheet() dulu dari editor.');
    }
  });
  return { sh, h, rows };
}

function cariBarisId_(rows, kolId, id) {
  id = String(id || '').trim();
  if (!id) return -1;
  for (let r = 1; r < rows.length; r++) {
    if (String(rows[r][kolId]).trim() === id) return r;
  }
  return -1;
}

function bolehUbah_(user, pemilik) {
  return user.role === 'admin' || pemilik === String(user.email).trim().toLowerCase();
}
