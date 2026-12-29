import { useEffect, useState } from 'react';

/**
 * Halaman disimpan di hash URL: https://.../#/dashboard → 'dashboard'.
 * Pakai hash (bukan /dashboard) biar jalan di GitHub Pages tanpa setting server,
 * dan tombol Back di HP tetap balik ke halaman sebelumnya.
 */
function bacaHash(): string {
  return decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
}

export function useHash(): [string, (tujuan: string) => void] {
  const [hash, setHash] = useState(bacaHash);

  useEffect(() => {
    function waktuBerubah() {
      setHash(bacaHash());
    }
    window.addEventListener('hashchange', waktuBerubah);
    return () => window.removeEventListener('hashchange', waktuBerubah);
  }, []);

  function pindah(tujuan: string) {
    if (bacaHash() === tujuan) return;
    window.location.hash = '/' + tujuan;
  }

  return [hash, pindah];
}
