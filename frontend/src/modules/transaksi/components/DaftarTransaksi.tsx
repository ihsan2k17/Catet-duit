import { TombolHapus } from '@/shared/ui/TombolHapus';
import { rp } from '@/shared/utils/format';
import { tanggalPendek } from '@/shared/utils/periode';
import type { Transaksi } from '../transaksi.types';

/** Daftar transaksi terakhir + tombol Ubah / Hapus (kalau boleh). */
interface Props {
  daftar: Transaksi[] | null;
  tahunIni: string;
  editId: string | null;
  onUbah: (t: Transaksi) => void;
  onHapus: (t: Transaksi) => Promise<void>;
}

export function DaftarTransaksi({ daftar, tahunIni, editId, onUbah, onHapus }: Props) {
  return (
    <div className="panel">
      <h2>Transaksi terakhir</h2>
      {daftar && daftar.length > 0 && <p className="sub">{daftar.length} transaksi terbaru</p>}
      {!daftar && <p className="kosong">Memuat…</p>}
      {daftar && !daftar.length && <p className="kosong">Belum ada transaksi. Yuk catat yang pertama.</p>}
      {daftar && daftar.length > 0 && (
        <ul className="daftar-log">
          {daftar.map((t) => (
            <li key={t.id} className={'log-item trx-item' + (editId === t.id ? ' diedit' : '')} title={t.catatan || undefined}>
              <div className="log-kiri">
                {t.keterangan || t.kategori}
                <small>{[tanggalPendek(t.tanggal, tahunIni), t.kategori, t.akun].filter(Boolean).join(' · ')}</small>
              </div>
              <div className="log-kanan">
                <span className={'log-nilai' + (t.tipe === 'Pemasukan' ? ' plus' : '')}>
                  {(t.tipe === 'Pemasukan' ? '+' : '−') + rp(t.jumlah)}
                </span>
                {t.bolehUbah && (
                  <span className="aksi-mini">
                    <button type="button" className="tombol-mini" onClick={() => onUbah(t)}>
                      Ubah
                    </button>
                    <TombolHapus onHapus={() => onHapus(t)} />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
