import { rp } from '@/shared/utils/format';

/** Satu baris batang: nama | batang | nilai. Kalau onClick ada, barisnya jadi tombol. */
interface Props {
  nama: string;
  nilai: number;
  maks: number;
  keterangan: string;
  onClick?: () => void;
}

export function BarisBatang({ nama, nilai, maks, keterangan, onClick }: Props) {
  const lebar = maks > 0 ? Math.max(1.5, (nilai / maks) * 100) + '%' : '0';
  const isi = (
    <>
      <span className="batang-nama">{nama}</span>
      <span className="batang-jalur" aria-hidden="true">
        <span className="batang-isi" style={{ width: lebar }} />
      </span>
      <span className="batang-nilai">{rp(nilai)}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="batang bisa-klik" title={keterangan} onClick={onClick}>
        {isi}
      </button>
    );
  }
  return (
    <div className="batang" title={keterangan}>
      {isi}
    </div>
  );
}
