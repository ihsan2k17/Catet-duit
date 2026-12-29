import type { KunciMaster } from './datamaster.types';

/** Pengaturan tiap tab. Kunci = nama master di server (MASTER_DATA di datamaster.service.js). */
export interface PengaturanTab {
  judul: string;
  labelNama: string;
  contoh: string;
  maks: number;
  hurufBesar?: boolean;
  catatan: string;
}

export const TAB: Record<KunciMaster, PengaturanTab> = {
  kodeSaham: { judul: 'Kode Saham', labelNama: 'Kode saham', contoh: 'Mis. BBCA', maks: 20, hurufBesar: true, catatan: 'Pilihan kode di halaman Transaksi Saham.' },
  jenisReksadana: { judul: 'Jenis Reksadana', labelNama: 'Jenis reksadana', contoh: 'Mis. Pasar Uang', maks: 60, catatan: 'Buat ngelompokin produk reksadana.' },
  produkReksadana: { judul: 'Produk Reksadana', labelNama: 'Nama produk', contoh: 'Mis. Sucorinvest Money Market Fund', maks: 120, catatan: 'Pilihan produk di halaman Transaksi Reksadana.' },
  jenisTransaksi: {
    judul: 'Jenis Transaksi',
    labelNama: 'Jenis transaksi',
    contoh: 'Mis. Pembelian',
    maks: 60,
    catatan: 'Dipakai di halaman Saham & Reksadana. Arah nentuin saham / unit-nya nambah atau berkurang.',
  },
};

export const URUTAN_TAB: KunciMaster[] = ['kodeSaham', 'jenisReksadana', 'produkReksadana', 'jenisTransaksi'];
