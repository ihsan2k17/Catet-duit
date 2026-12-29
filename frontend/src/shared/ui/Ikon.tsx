/** Ikon garis sederhana (SVG), ukuran ngikut font, warna ngikut teks. */
interface Props {
  nama: 'menu' | 'tutup' | 'panah' | 'keluar';
  ukuran?: number;
}

export function Ikon({ nama, ukuran = 22 }: Props) {
  const umum = {
    width: ukuran,
    height: ukuran,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (nama === 'menu') return <svg {...umum}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  if (nama === 'tutup') return <svg {...umum}><path d="M6 6l12 12M18 6L6 18" /></svg>;
  if (nama === 'panah') return <svg {...umum}><path d="m6 9 6 6 6-6" /></svg>;
  return <svg {...umum}><path d="M15 17l5-5-5-5M20 12H9M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" /></svg>;
}
