/** Request halaman Data Master. Server: src/modules/data-master/ */
import { panggilSesi } from '@/shared/api/client';
import type { HasilAksi } from '@/shared/types';
import type { DataMaster, DataSimpanMaster, KunciMaster } from './datamaster.types';

export const dataMasterService = {
  /** Semua master sekaligus + boleh ngubah atau nggak (cuma admin). */
  semua: () => panggilSesi<DataMaster>('getDataMaster'),
  simpan: (jenis: KunciMaster, data: DataSimpanMaster) => panggilSesi<HasilAksi>('simpanDataMaster', jenis, data),
  hapus: (jenis: KunciMaster, nama: string) => panggilSesi<HasilAksi>('hapusDataMaster', jenis, nama),
};
