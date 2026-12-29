import { labelPeriode, type Mode } from '@/shared/utils/periode';

/** ‹ Kamis, 17 Desember 2026 › — tombol › mati kalau udah di periode sekarang. */
interface Props {
  mode: Mode;
  periode: string | null;
  bisaMaju: boolean;
  onGeser: (arah: number) => void;
  nama: string; // buat label pembaca layar, mis. "ringkasan transaksi"
}

export function NavPeriode({ mode, periode, bisaMaju, onGeser, nama }: Props) {
  return (
    <div className="nav-periode">
      <button type="button" className="tombol tombol-ikon-kotak" onClick={() => onGeser(-1)} disabled={!periode} aria-label={'Periode sebelumnya, ' + nama}>
        ‹
      </button>
      <span className="nav-periode-label" aria-live="polite">
        {periode ? labelPeriode(mode, periode) : 'Memuat…'}
      </span>
      <button type="button" className="tombol tombol-ikon-kotak" onClick={() => onGeser(1)} disabled={!periode || !bisaMaju} aria-label={'Periode berikutnya, ' + nama}>
        ›
      </button>
    </div>
  );
}
