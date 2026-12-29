import { useEffect, useState, type ReactNode } from 'react';

/**
 * Tabel yang barisnya bisa ratusan (mis. jadwal cicilan 360 bulan).
 * Awalnya cuma nampilin `awal` baris (bawaan 24), sisanya lewat tombol "Tampilkan semua" — biar HP nggak berat.
 * Di HP tabel cuma bisa digeser ke samping (nggak punya scroll atas-bawah sendiri), biar halaman nggak kerasa nyangkut.
 *
 *   <TabelPanjang kolom={['Bulan ke', 'Saldo']} data={rincian} satuan="bulan"
 *     baris={(r) => <tr key={r.id}><td>{r.id}</td><td>{rp(r.saldo)}</td></tr>} />
 */
interface Props<T> {
  kolom: ReactNode[];
  data: T[];
  baris: (item: T, i: number) => ReactNode;
  satuan?: string;
  awal?: number;
  className?: string;
}

export function TabelPanjang<T>({ kolom, data, baris, satuan = 'baris', awal = 24, className = '' }: Props<T>) {
  const [semua, setSemua] = useState(false);
  useEffect(() => setSemua(false), [data]); // data baru → mulai dari ringkas lagi

  const tampil = semua ? data : data.slice(0, awal);
  return (
    <>
      <div className="tabel-wadah">
        <table className={'tabel ' + className}>
          <thead>
            <tr>
              {kolom.map((k, i) => (
                <th key={i}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>{tampil.map(baris)}</tbody>
        </table>
      </div>
      {!semua && data.length > awal && (
        <button type="button" className="tombol kecil tombol-semua" onClick={() => setSemua(true)}>
          Tampilkan semua ({data.length} {satuan})
        </button>
      )}
    </>
  );
}
