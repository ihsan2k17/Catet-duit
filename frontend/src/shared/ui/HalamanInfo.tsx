/**
 * Placeholder buat halaman yang belum dipindah ke React.
 * Sementara masih bisa dibuka di tampilan lama (URL /exec yang sama, dibuka langsung di browser).
 */
interface Props {
  judul: string;
}

export function BelumDipindah({ judul }: Props) {
  const urlLama = import.meta.env.VITE_API_URL || '';
  return (
    <section className="panel panel-kosong">
      <h2>{judul}</h2>
      <p>Halaman ini belum dipindah ke tampilan baru.</p>
      {urlLama && (
        <a className="tombol tombol-garis" href={urlLama} target="_blank" rel="noopener noreferrer">
          Buka di tampilan lama
        </a>
      )}
    </section>
  );
}

/** Menu ada di daftar user, tapi kosong / nggak boleh dibuka. */
export function TanpaAkses({ pesan }: { pesan: string }) {
  return (
    <section className="panel panel-kosong">
      <p>{pesan}</p>
    </section>
  );
}
