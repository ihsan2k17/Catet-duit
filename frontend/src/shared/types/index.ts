/** Tipe data yang dipakai bareng banyak modul. Tipe khusus 1 fitur ada di modules/<fitur>/<fitur>.types.ts */

export interface User {
  email: string;
  role: string;
}

/** 1 baris menu dari ambilMenu(token). parent kosong = menu utama. */
export interface MenuItem {
  key: string;
  label: string;
  icon?: string;
  parent?: string;
  grup?: boolean;
}

/** Setting publik dari configPublik() (boleh dibaca sebelum login). */
export interface ConfigPublik {
  registerBuka: boolean;
  minPassword: number;
}

/** Balikan umum fungsi server yang nyimpen / ngehapus: { ok, pesan } */
export interface HasilAksi {
  ok: boolean;
  pesan: string;
}

/** File yang dikirim ke server (base64 tanpa awalan data:...). */
export interface FileKirim {
  nama: string;
  tipe: string;
  data: string;
}

/** 1 baris hasil upload Excel. Kolom isinya beda tiap fitur (T). */
export type BarisUpload<T> = T & { baris: number; status: 'Berhasil' | 'Gagal' | string; keterangan: string };

/** Balikan upload Excel (uploadSahamTransaksi / uploadReksadanaTransaksi) */
export interface HasilUpload<T> {
  ok: boolean;
  pesan: string;
  berhasil?: number;
  gagal?: number;
  hasil: BarisUpload<T>[];
}
