import { useEffect, useRef, useState } from 'react';
import { pesanError } from '@/shared/api/client';

/**
 * Pola yang sama di semua simulasi: baca & cek isian → kirim ke server → tampilin hasil.
 *
 *   const h = useHitung<HasilKpr, IsianKpr>();
 *   h.hitung(bacaIsian, (isian) => analisaService.kpr(skema, isian.params));
 *   onChange isian → h.tandaiBerubah()
 *
 * - bacaIsian boleh `throw new Error('pesan')` → pesannya ditampilin, nggak jadi kirim.
 * - Hasil dari hitungan lama (keburu ada hitungan baru / batal()) dibuang.
 * - Hasil keluar → layar lompat ke bagian hasil (refHasil).
 */
export function useHitung<H, I>() {
  const [hasil, setHasil] = useState<{ data: H; isian: I } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState('');
  const [berubah, setBerubah] = useState(false);
  const nomor = useRef(0);
  const refHasil = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hasil) refHasil.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hasil]);

  async function hitung(baca: () => I, kirim: (isian: I) => Promise<H>) {
    setError('');
    setBerubah(false);
    let isian: I;
    try {
      isian = baca();
    } catch (err) {
      setError(pesanError(err));
      return;
    }
    const n = ++nomor.current;
    setSibuk(true);
    try {
      const data = await kirim(isian);
      if (n === nomor.current) setHasil({ data, isian });
    } catch (err) {
      if (n === nomor.current) setError(pesanError(err));
    }
    if (n === nomor.current) setSibuk(false);
  }

  /** Isian diubah padahal hasil lagi kelihatan → kasih tahu hasilnya belum ke-update. */
  function tandaiBerubah() {
    if (hasil) setBerubah(true);
  }

  /** Buang hasil & hitungan yang lagi jalan (mis. ganti skema). */
  function batal() {
    nomor.current++;
    setHasil(null);
    setSibuk(false);
    setError('');
    setBerubah(false);
  }

  const pesan = error
    ? { teks: error, jenis: '' }
    : berubah && hasil
      ? { teks: 'Ada isian yang berubah. Klik Hitung lagi buat update hasilnya.', jenis: 'netral' }
      : { teks: '', jenis: '' };

  return { hasil, sibuk, pesan, refHasil, hitung, tandaiBerubah, batal };
}
