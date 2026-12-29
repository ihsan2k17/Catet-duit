import { bikinXlsx, capWaktu, GAYA, judul, selStatus, unduh, type Sel } from '@/shared/utils/excel';
import type { HasilUpload } from '@/shared/types';
import type { KolomUploadReksadana, MasterReksadana } from '../reksadana.types';

/** Kolom template = isian modal Tambah record. Portfolio = yang lagi dibuka. Tahun, keuntungan, user otomatis. */
const KOLOM = ['tanggal', 'jenis transaksi', 'jenis reksadana', 'produk reksadana', 'jumlah uang', 'nav', 'jumlah unit'];
const LEBAR = [
  { lebar: 14, gaya: GAYA.tanggal },
  { lebar: 16 },
  { lebar: 16 },
  { lebar: 34 },
  { lebar: 16, gaya: GAYA.rupiah },
  { lebar: 14, gaya: GAYA.desimal },
  { lebar: 14, gaya: GAYA.desimal },
];

/** Template: sheet "Transaksi" (yang diisi) + sheet "Daftar" (pilihan dari master + petunjuk) */
export function unduhTemplate(master: MasterReksadana, namaPortfolio: string) {
  const m = master;
  const pilihan = [];
  if (m.jenisTransaksi.length) pilihan.push({ sqref: 'B2:B1001', formula: 'Daftar!$A$2:$A$' + (m.jenisTransaksi.length + 1), pesan: 'Pilih jenis transaksi dari daftar (sheet Daftar).' });
  if (m.jenisReksadana.length) pilihan.push({ sqref: 'C2:C1001', formula: 'Daftar!$C$2:$C$' + (m.jenisReksadana.length + 1), pesan: 'Pilih jenis reksadana dari daftar (sheet Daftar).' });
  if (m.produk.length) pilihan.push({ sqref: 'D2:D1001', formula: 'Daftar!$E$2:$E$' + (m.produk.length + 1), pesan: 'Produk harus ada di Master Product Reksadana (sheet Daftar).' });

  const petunjuk = [
    'Isi transaksi di sheet "Transaksi", satu baris satu transaksi.',
    'Semua baris masuk ke portfolio "' + namaPortfolio + '".',
    'jenis transaksi & produk reksadana pilih dari daftar di sheet ini.',
    'jenis reksadana boleh kosong (ikut produknya).',
    'Tanggal: 17/12/2026 atau 2026-12-17.',
    'NAV & jumlah unit boleh desimal, mis. 1.234,5678.',
    'jumlah unit boleh kosong = jumlah uang ÷ NAV.',
    'Jangan ubah nama kolom di baris pertama.',
  ];
  const daftar: Sel[][] = [[judul('jenis transaksi'), '', judul('jenis reksadana'), '', judul('produk reksadana'), judul('jenis'), '', judul('petunjuk')]];
  const banyak = Math.max(m.jenisTransaksi.length, m.jenisReksadana.length, m.produk.length, petunjuk.length);
  for (let i = 0; i < banyak; i++) {
    daftar.push([
      m.jenisTransaksi[i]?.jenis || '',
      '',
      m.jenisReksadana[i]?.jenisReksadana || '',
      '',
      m.produk[i]?.produkReksadana || '',
      m.produk[i]?.jenisReksadana || '',
      '',
      petunjuk[i] || '',
    ]);
  }
  unduh(
    bikinXlsx([
      { nama: 'Transaksi', beku: true, kolom: LEBAR, pilihan, baris: [KOLOM.map(judul)] },
      { nama: 'Daftar', beku: true, kolom: [{ lebar: 18 }, { lebar: 3 }, { lebar: 18 }, { lebar: 3 }, { lebar: 36 }, { lebar: 16 }, { lebar: 3 }, { lebar: 60 }], baris: daftar },
    ]),
    'template transaksi reksadana.xlsx',
  );
}

/** File hasil: semua baris dari file + status Berhasil / Gagal + alasannya. Bisa langsung dipakai upload ulang. */
export function unduhHasil(res: HasilUpload<KolomUploadReksadana>) {
  const baris: Sel[][] = [[...KOLOM, 'status', 'keterangan', 'baris di file'].map(judul)];
  for (const h of res.hasil) {
    baris.push([
      /^\d{4}-\d{2}-\d{2}$/.test(h.tanggal) ? { tgl: h.tanggal } : h.tanggal,
      h.jenisTransaksi,
      h.jenisReksadana,
      h.produkReksadana,
      typeof h.jumlahUang === 'number' ? { v: h.jumlahUang, s: GAYA.rupiah } : h.jumlahUang,
      typeof h.nav === 'number' ? { v: h.nav, s: GAYA.desimal } : h.nav,
      typeof h.jumlahUnit === 'number' ? (h.jumlahUnit ? { v: h.jumlahUnit, s: GAYA.desimal } : '') : h.jumlahUnit,
      selStatus(h.status),
      h.keterangan,
      h.baris,
    ]);
  }
  unduh(bikinXlsx([{ nama: 'Hasil', beku: true, baris, kolom: [...LEBAR, { lebar: 12 }, { lebar: 60 }, { lebar: 12 }] }]), 'hasil upload reksadana ' + capWaktu() + '.xlsx');
}
