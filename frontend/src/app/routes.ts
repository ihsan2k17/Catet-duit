import type { ComponentType, LazyExoticComponent } from 'react';
import { halamanAnalisa } from '@/modules/analisa-keuangan';
import { halamanDashboard } from '@/modules/dashboard';
import { halamanDataMaster } from '@/modules/data-master';
import { halamanKelolaMenu } from '@/modules/kelola-menu';
import { halamanKelolaUser } from '@/modules/kelola-user';
import { halamanReksadana } from '@/modules/reksadana';
import { halamanSaham } from '@/modules/saham';
import { halamanSetup } from '@/modules/setup';
import { halamanTransaksi } from '@/modules/transaksi';

/**
 * key menu (sama kayak di sheet menu) → komponen halaman.
 * Halaman dimuat pas pertama dibuka (lazy), jadi HP nggak perlu download semua halaman di awal.
 */
export type DaftarHalaman = Record<string, ComponentType | LazyExoticComponent<ComponentType>>;

/**
 * Semua halaman yang udah ada di versi React, dikumpulin dari tiap modul (modules/<fitur>/index.ts).
 * Menu yang belum ada di sini otomatis nampilin "Halaman ini belum dipindah".
 * Modul baru: bikin modules/<fitur>/index.ts yang ngekspor daftar halamannya, terus gabungin di sini.
 */
export const DAFTAR_HALAMAN: DaftarHalaman = {
  ...halamanDashboard,
  ...halamanTransaksi,
  ...halamanAnalisa,
  ...halamanReksadana,
  ...halamanSaham,
  ...halamanDataMaster,
  ...halamanKelolaMenu,
  ...halamanKelolaUser,
  ...halamanSetup,
};

/** Halaman yang boleh dibuka TANPA login (dari tombol "Analisa Keuangan" di layar login). */
export const HALAMAN_PUBLIK: DaftarHalaman = {
  ...halamanAnalisa,
};
