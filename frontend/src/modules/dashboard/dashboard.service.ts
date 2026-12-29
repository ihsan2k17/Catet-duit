/**
 * Request halaman Dashboard. Server: src/server/Dashboard.js
 * periode null → server yang milih (hari / bulan / tahun ini).
 */
import { panggilSesi } from '@/shared/api/client';
import type { Mode } from '@/shared/utils/periode';
import type { DataReksadana, DataSaham, DataTransaksi } from './dashboard.types';

export const dashboardService = {
  transaksi: (mode: Mode, periode: string | null) => panggilSesi<DataTransaksi>('ambilDashboard', mode, periode),
  saham: (mode: Mode, periode: string | null) => panggilSesi<DataSaham>('AmbilDashboardSaham', mode, periode),
  reksadana: (mode: Mode, periode: string | null) => panggilSesi<DataReksadana>('ambilDashboardReksadana', mode, periode),
};
