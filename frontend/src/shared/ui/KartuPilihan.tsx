/** Tombol besar berisi ikon + judul + keterangan (mis. pilih alat analisa, pilih skema KPR). */
interface Props {
  ikon: string;
  judul: string;
  ket: string;
  onClick: () => void;
  autoFocus?: boolean;
}

export function KartuPilihan({ ikon, judul, ket, onClick, autoFocus }: Props) {
  return (
    <button type="button" className="kartu-pilihan" onClick={onClick} autoFocus={autoFocus}>
      <span className="kartu-pilihan-ikon" aria-hidden="true">
        {ikon}
      </span>
      <span>
        <b>{judul}</b>
        <small>{ket}</small>
      </span>
    </button>
  );
}
