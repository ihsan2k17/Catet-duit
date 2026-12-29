import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { pesanError } from '@/shared/api/client';

/**
 * Ambil data dari server pas halaman dibuka (dan tiap deps berubah).
 *
 *   const { data, memuat, error, muatUlang } = useMuat(() => transaksiService.terbaru(), []);
 *
 * - Jawaban yang telat (udah ada permintaan lebih baru) dibuang.
 * - muatUlang() buat ngambil lagi, mis. abis simpan / hapus.
 */
export function useMuat<T>(ambil: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState('');
  const nomorMinta = useRef(0);

  const muatUlang = useCallback(async () => {
    const nomor = ++nomorMinta.current;
    setMemuat(true);
    try {
      const hasil = await ambil();
      if (nomor !== nomorMinta.current) return;
      setData(hasil);
      setError('');
    } catch (err) {
      if (nomor !== nomorMinta.current) return;
      setError(pesanError(err));
    }
    if (nomor === nomorMinta.current) setMemuat(false);
  }, deps);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  return { data, setData, memuat, error, muatUlang };
}
