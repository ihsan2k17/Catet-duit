/**
 * Request Analisa Keuangan. Server: src/modules/analisa-keuangan/analisa.service.js
 * Semua fungsi ini publik (nggak nyentuh spreadsheet), jadi bisa dipakai tanpa login → pakai panggil(), bukan panggilSesi().
 */
import { panggil } from '@/shared/api/client';
import type { BulanDca, HasilKpr, HasilKreditKendaraan, KeySkemaKpr, ParamKpr, PeriodeDca } from './analisa.types';

/** Nama fungsi server buat tiap skema KPR. */
const FUNGSI_KPR: Record<KeySkemaKpr, string> = {
  konvensional: 'CalculationKprKonvensional',
  syariah: 'CalculationKprSyariah',
  subsidi: 'CalculationKprSubsidi',
  inhouse: 'CalculationKprInHouse',
};

export const analisaService = {
  /** Simulasi DCA. persen = perkiraan return per tahun. */
  dca: (periode: PeriodeDca[], persen: number) => panggil<BulanDca[]>('CalculationDataCostAveragingAllVariance', periode, persen),

  /** Cek bunga kredit kendaraan. tanggal = jatuh tempo pertama 'yyyy-mm-dd'. */
  kreditKendaraan: (harga: number, dp: number, cicilan: number, tenorTahun: number, tanggal: string) =>
    panggil<HasilKreditKendaraan>('CalculationKreditKendaraanBermotor', harga, dp, cicilan, tenorTahun, tanggal),

  /** Simulasi KPR sesuai skema. */
  kpr: (skema: KeySkemaKpr, params: ParamKpr) => panggil<HasilKpr>(FUNGSI_KPR[skema], params),
};
