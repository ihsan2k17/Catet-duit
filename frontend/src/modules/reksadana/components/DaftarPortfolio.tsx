import type { Portfolio } from '../reksadana.types';

/** Langkah 1: kartu portfolio milik user. */
interface Props {
  daftar: Portfolio[] | null;
  onPilih: (p: Portfolio) => void;
  onTambah: () => void;
}

export function DaftarPortfolio({ daftar, onPilih, onTambah }: Props) {
  if (!daftar) return <p className="kosong">Memuat portfolio…</p>;
  if (!daftar.length) {
    return (
      <div className="panel panel-kosong">
        <p>Belum ada portfolio. Bikin portfolio pertama lu dulu, misalnya "Dana Darurat" atau "Pensiun".</p>
        <button type="button" className="tombol tombol-utama" onClick={onTambah}>
          + Bikin portfolio
        </button>
      </div>
    );
  }
  return (
    <div className="rd-portfolio-grid">
      {daftar.map((p) => (
        <button key={p.portfolioId} type="button" className="rd-portfolio" onClick={() => onPilih(p)}>
          <b>{p.portfolio}</b>
          {p.keterangan && <small>{p.keterangan}</small>}
          <small className="rd-jumlah">{p.jumlahTransaksi ? p.jumlahTransaksi + ' transaksi' : 'Belum ada transaksi'}</small>
        </button>
      ))}
    </div>
  );
}
