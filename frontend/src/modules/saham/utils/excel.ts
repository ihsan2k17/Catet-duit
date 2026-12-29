import { bikinXlsx, capWaktu, GAYA, judul, selStatus, unduh, type Sel } from '@/shared/utils/excel';
import type { HasilUpload } from '@/shared/types';
import type { JenisTransaksi, KodeSaham, KolomUploadSaham } from '../saham.types';

/** Kolom template = isian modal Tambah record. Tahun, total, user dihitung otomatis di server. */
const KOLOM = ['tanggal', 'jenis', 'rekening dana nasabah', 'jenis saham', 'satuan lot', 'harga per lembar', 'ppn'];
const LEBAR = [{ lebar: 14, gaya: GAYA.tanggal }, { lebar: 14 }, { lebar: 24 }, { lebar: 14 }, { lebar: 12 }, { lebar: 18, gaya: GAYA.rupiah }, { lebar: 14, gaya: GAYA.rupiah }];

/** Template: sheet "Transaksi" (yang diisi) + sheet "Daftar" (pilihan jenis & kode saham dari master) */
export function unduhTemplate(daftarJenis: JenisTransaksi[], saham: KodeSaham[]) {
  const jenis = [...new Set(daftarJenis.map((j) => j.jenis))];
  const pilihan = [];
  if (jenis.length) pilihan.push({ sqref: 'B2:B1001', formula: 'Daftar!$A$2:$A$' + (jenis.length + 1), pesan: 'Pilih jenis dari daftar (sheet Daftar).' });
  if (saham.length) pilihan.push({ sqref: 'D2:D1001', formula: 'Daftar!$C$2:$C$' + (saham.length + 1), pesan: 'Kode saham harus ada di Master Jenis Saham (sheet Daftar).' });
  const petunjuk = [
    'Isi transaksi di sheet "Transaksi", satu baris satu transaksi.',
    'Kolom jenis & jenis saham pilih dari daftar di sheet ini.',
    'Tanggal: 17/12/2026 atau 2026-12-17. Satuan lot angka bulat.',
    'ppn boleh kosong. Tahun, total harga, user diisi otomatis.',
    'Jangan ubah nama kolom di baris pertama.',
  ];
  const daftar: Sel[][] = [[judul('jenis'), '', judul('jenis saham'), judul('keterangan'), '', judul('petunjuk')]];
  for (let i = 0; i < Math.max(jenis.length, saham.length, petunjuk.length); i++) {
    daftar.push([jenis[i] || '', '', saham[i]?.jenisSaham || '', saham[i]?.keterangan || '', '', petunjuk[i] || '']);
  }
  unduh(
    bikinXlsx([
      { nama: 'Transaksi', beku: true, kolom: LEBAR, pilihan, baris: [KOLOM.map(judul)] },
      { nama: 'Daftar', beku: true, kolom: [{ lebar: 16 }, { lebar: 3 }, { lebar: 14 }, { lebar: 30 }, { lebar: 3 }, { lebar: 60 }], baris: daftar },
    ]),
    'template transaksi saham.xlsx',
  );
}

/** File hasil: semua baris dari file yang di-upload + status Berhasil / Gagal + alasannya. Bisa langsung dipakai upload ulang. */
export function unduhHasil(res: HasilUpload<KolomUploadSaham>) {
  const baris: Sel[][] = [[...KOLOM, 'status', 'keterangan', 'baris di file'].map(judul)];
  for (const h of res.hasil) {
    baris.push([
      /^\d{4}-\d{2}-\d{2}$/.test(h.tanggal) ? { tgl: h.tanggal } : h.tanggal,
      h.jenis,
      h.rekeningDanaNasabah,
      h.jenisSaham,
      h.satuanLot,
      typeof h.hargaPerLembar === 'number' ? { v: h.hargaPerLembar, s: GAYA.rupiah } : h.hargaPerLembar,
      typeof h.ppn === 'number' && h.ppn ? { v: h.ppn, s: GAYA.rupiah } : typeof h.ppn === 'number' ? '' : h.ppn,
      selStatus(h.status),
      h.keterangan,
      h.baris,
    ]);
  }
  unduh(bikinXlsx([{ nama: 'Hasil', beku: true, baris, kolom: [...LEBAR, { lebar: 12 }, { lebar: 60 }, { lebar: 12 }] }]), 'hasil upload transaksi saham ' + capWaktu() + '.xlsx');
}
