/**
 * Contoh.js — data contoh buat nyobain dashboard. Run dari editor.
 *
 *   isiContohTransaksi()   → isi transaksi 120 hari terakhir buat tiap user aktif.
 *                            Kategorinya diambil dari sheet Kategori, kolom Catatan = "contoh".
 *   hapusContohTransaksi() → hapus semua transaksi yang Catatan-nya "contoh".
 *                            Transaksi asli lu nggak kesentuh.
 */

const PENANDA_CONTOH = 'contoh';

function isiContohTransaksi() {
  hanyaPemilik_();
  const ss = bukaSpreadsheet_();
  const sh = ss.getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
  const headers = CONFIG.SHEETS.TRANSAKSI.headers;

  const { data, kol } = sheetUsers_();
  const emails = data
    .slice(1)
    .filter((r) => isAktif_(r[kol.aktif]))
    .map((r) => String(r[kol.email]).trim().toLowerCase())
    .filter(Boolean);
  if (!emails.length) throw new Error('Belum ada user aktif di sheet users.');

  const kategori = ss
    .getSheetByName(CONFIG.SHEETS.KATEGORI.name)
    .getDataRange()
    .getValues()
    .slice(1)
    .filter((r) => r[0]);
  const katKeluar = kategori.filter((r) => r[1] === 'Pengeluaran').map((r) => r[0]);
  const katMasuk = kategori.filter((r) => r[1] === 'Pemasukan').map((r) => r[0]);
  if (!katKeluar.length || !katMasuk.length) {
    throw new Error('Sheet Kategori butuh minimal 1 kategori Pengeluaran dan 1 Pemasukan.');
  }

  const akun = ['Cash', 'BCA', 'GoPay'];
  const acak = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const kini = new Date();
  const rows = [];

  emails.forEach((email) => {
    for (let i = 0; i < 120; i++) {
      const tgl = new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - i, 12);
      const n = Math.floor(Math.random() * 4); // 0–3 pengeluaran per hari
      for (let k = 0; k < n; k++) {
        const kat = acak(katKeluar);
        const jumlah = Math.round((10000 + Math.random() * 190000) / 1000) * 1000;
        rows.push(barisTransaksi_(headers, tgl, kat, 'Pengeluaran', jumlah, acak(akun), email));
      }
      if (tgl.getDate() === 25) {
        rows.push(barisTransaksi_(headers, tgl, katMasuk[0], 'Pemasukan', 8000000, 'BCA', email));
      }
    }
  });

  const mulai = sh.getLastRow() + 1;
  const kurang = mulai + rows.length - 1 - sh.getMaxRows();
  if (kurang > 0) sh.insertRowsAfter(sh.getMaxRows(), kurang);
  sh.getRange(mulai, 1, rows.length, headers.length).setValues(rows);
  console.log(rows.length + ' transaksi contoh ditambahin buat: ' + emails.join(', '));
}

function hapusContohTransaksi() {
  hanyaPemilik_();
  const sh = bukaSpreadsheet_().getSheetByName(CONFIG.SHEETS.TRANSAKSI.name);
  const data = sh.getDataRange().getValues();
  const iCatatan = data[0].map((x) => String(x).trim().toLowerCase()).indexOf('catatan');

  // Hapus dari bawah ke atas, per blok baris yang nyambung (biar cepet).
  let jumlah = 0;
  let r = data.length - 1;
  while (r >= 1) {
    if (String(data[r][iCatatan]).trim().toLowerCase() !== PENANDA_CONTOH) {
      r--;
      continue;
    }
    let awal = r;
    while (awal - 1 >= 1 && String(data[awal - 1][iCatatan]).trim().toLowerCase() === PENANDA_CONTOH) {
      awal--;
    }
    sh.deleteRows(awal + 1, r - awal + 1);
    jumlah += r - awal + 1;
    r = awal - 1;
  }
  console.log(jumlah + ' transaksi contoh dihapus.');
}

function barisTransaksi_(headers, tgl, kategori, tipe, jumlah, akun, email) {
  const isi = {
    Tanggal: tgl,
    Keterangan: (tipe === 'Pemasukan' ? 'Contoh ' : 'Contoh belanja ') + kategori.toLowerCase(),
    Kategori: kategori,
    Tipe: tipe,
    Jumlah: jumlah,
    Akun: akun,
    Catatan: PENANDA_CONTOH,
    Email: teksAman_(email, 200),
    ID: idBaru_(),
    Dibuat: tgl,
  };
  return headers.map((h) => (h in isi ? isi[h] : ''));
}
