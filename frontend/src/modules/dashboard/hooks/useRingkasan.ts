import { useEffect, useRef, useState } from 'react';
import { pesanError } from '@/shared/api/client';
import type { Mode } from '@/shared/utils/periode';
import type { DataPeriode } from '../dashboard.types';

/**
 * Ambil data 1 bagian ringkasan tiap mode / periode berubah.
 *   ambil = fungsi dari dashboard.service.ts, mis. dashboardService.transaksi
 * - periode null → server yang milih (hari / bulan / tahun ini).
 * - Kalau ada permintaan baru sebelum yang lama balik, jawaban lama dibuang (nomorMinta).
 * - Sesi habis udah diurus di shared/api/client.ts (otomatis balik ke login).
 */
export function useRingkasan<T extends DataPeriode>(
  ambil: (mode: Mode, periode: string | null) => Promise<T>,
  mode: Mode,
  periode: string | null,
  onData: (res: T) => void,
) {
  const [data, setData] = useState<T | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState('');
  const nomorMinta = useRef(0);
  const onDataTerbaru = useRef(onData);
  onDataTerbaru.current = onData;

  useEffect(() => {
    // Data yang ada udah pas (mis. periode baru aja diisi dari jawaban server) → nggak usah minta lagi
    if (data && data.mode === mode && data.periode === periode) return;

    const nomor = ++nomorMinta.current;
    setMemuat(true);
    ambil(mode, periode)
      .then((res) => {
        if (nomor !== nomorMinta.current) return;
        setData(res);
        setError('');
        setMemuat(false);
        onDataTerbaru.current(res);
      })
      .catch((err: unknown) => {
        if (nomor !== nomorMinta.current) return;
        setError(pesanError(err));
        setMemuat(false);
      });
  }, [ambil, mode, periode]);

  return { data, memuat, error };
}
