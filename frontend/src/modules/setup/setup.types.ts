/** Tipe data halaman Setup. Bentuknya ngikut src/server/SetupWeb.js + Setup.js (rencanaSetup_) */

/** Kondisi 1 sheet dibanding CONFIG */
export interface KondisiSheet {
  nama: string;
  /** Sheet belum ada → bakal dibikin */
  baru: boolean;
  baris: number;
  kolomTambah: string[];
  kolomTimpa: { kolom: string; lama: string; baru: string }[];
}

/** cekSetup(token): kondisi sekarang + apa yang bakal berubah (nggak nulis apa-apa) */
export interface RencanaSetup {
  sheets: KondisiSheet[];
  menuBaru: string[];
  settingBaru: string[];
  kategoriAwal: boolean;
  url: string;
  namaFile: string;
}

/** jalankanSetupWeb(token) */
export interface HasilSetup {
  ringkas: string[];
}
