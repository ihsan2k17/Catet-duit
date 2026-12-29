/** Tipe data halaman Kelola Menu. Bentuknya ngikut src/modules/menu/menu.service.js */

/** 1 baris sheet menu (versi lengkap buat admin, termasuk yang nonaktif). */
export interface BarisMenu {
  key: string;
  label: string;
  icon: string;
  /** Kosong = semua role boleh lihat */
  role: string[];
  urutan: number;
  aktif: boolean;
  /** Key menu grup. Kosong = menu utama. */
  parent: string;
}

/** DaftarMenu(token) */
export interface DaftarMenuAdmin {
  menu: BarisMenu[];
  roles: string[];
}

/** Yang dikirim ke TambahMenu(token, data) / UbahMenu(token, key, data) */
export interface DataMenu {
  key?: string;
  label?: string;
  icon?: string;
  aktif?: boolean;
  role?: string[];
  parent?: string;
  urutan?: number;
}
