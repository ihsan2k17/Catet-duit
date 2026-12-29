import { useEffect, useState } from 'react';

const HP = '(max-width: 767px)';

/** true kalau lebar layar HP (< 768px). Ikut berubah kalau HP diputar / jendela di-resize. */
export function useLayarHp(): boolean {
  const [hp, setHp] = useState(() => window.matchMedia(HP).matches);
  useEffect(() => {
    const mq = window.matchMedia(HP);
    function berubah() {
      setHp(mq.matches);
    }
    mq.addEventListener('change', berubah);
    return () => mq.removeEventListener('change', berubah);
  }, []);
  return hp;
}
