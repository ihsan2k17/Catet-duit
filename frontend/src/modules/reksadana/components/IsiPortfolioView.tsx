import { desimal, rp } from '@/shared/utils/format';
import { tanggalPendek } from '@/shared/utils/periode';
import type { IsiPortfolio } from '../reksadana.types';

/** Langkah 2: isi portfolio (unit per produk + modal + keuntungan) dan riwayat transaksinya. */
export function IsiPortfolioView({ isi }: { isi: IsiPortfolio | null }) {
  const tahunIni = String(new Date().getFullYear());
  const ringkasan = isi?.ringkasan || [];
  const daftar = isi?.daftar || [];
  const totalModal = ringkasan.reduce((s, r) => s + r.modal, 0);
  const totalUntung = ringkasan.reduce((s, r) => s + r.keuntungan, 0);
  const dipegang = ringkasan.filter((r) => r.unit > 0).length;

  return (
    <>
      <div className="panel">
        <h2>Isi portfolio</h2>
        {dipegang > 0 && <p className="sub">{dipegang} produk dipegang</p>}
        {!isi && <p className="kosong">Memuat…</p>}
        {isi && !ringkasan.length && <p className="kosong">Belum ada transaksi di portfolio ini.</p>}
        {ringkasan.length > 0 && (
          <>
            <div className="chip">
              <span>
                Modal <b>{rp(totalModal)}</b>
              </span>
              <span>
                Keuntungan terealisasi <b>{(totalUntung > 0 ? '+' : totalUntung < 0 ? '−' : '') + rp(Math.abs(totalUntung))}</b>
              </span>
            </div>
            <ul className="daftar-log">
              {ringkasan.map((r) => (
                <li key={r.produkReksadana} className="log-item">
                  <div className="log-kiri">
                    {r.produkReksadana}
                    <small>
                      {r.jenisReksadana} · {r.jumlahTransaksi} transaksi
                    </small>
                  </div>
                  <div className="log-kanan">
                    <span className="log-nilai">{r.unit > 0 ? desimal(r.unit) + ' unit' : 'Habis dijual'}</span>
                    {r.unit > 0 && <small className="log-kecil">modal {rp(r.modal)}</small>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="panel">
        <h2>Riwayat transaksi</h2>
        <p className="sub">{!isi ? 'Memuat…' : daftar.length ? daftar.length + ' transaksi' : ''}</p>
        {isi && !daftar.length && <p className="kosong">Belum ada transaksi. Klik "+ Tambah record" buat nyatet yang pertama.</p>}
        {daftar.length > 0 && (
          <ul className="daftar-log">
            {daftar.map((t, i) => (
              <li key={i} className="log-item">
                <div className="log-kiri">
                  {t.produkReksadana} · <span className={'rd-jenis' + (t.arah === 'Masuk' ? ' plus' : t.arah === 'Keluar' ? ' minus' : '')}>{t.jenisTransaksi}</span>
                  <small>
                    {tanggalPendek(t.tanggal, tahunIni)} · {desimal(t.jumlahUnit)} unit × NAV {desimal(t.nav)}
                  </small>
                </div>
                <div className="log-kanan">
                  <span className="log-nilai">{(t.arah === 'Masuk' ? '+' : t.arah === 'Keluar' ? '−' : '') + rp(t.jumlahUang)}</span>
                  {t.keuntungan !== null && t.keuntungan !== undefined && (
                    <small className={'log-kecil ' + (t.keuntungan >= 0 ? 'plus' : 'minus')}>{(t.keuntungan >= 0 ? 'Untung ' : 'Rugi ') + rp(Math.abs(t.keuntungan))}</small>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
