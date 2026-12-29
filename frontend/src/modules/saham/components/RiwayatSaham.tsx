import { angka, rp } from '@/shared/utils/format';
import { tanggalPendek } from '@/shared/utils/periode';
import type { TransaksiSaham } from '../saham.types';
import { tanda } from '../utils/master';

/** Nominal utama 1 transaksi: total harga dalam lot, atau WD kalau bukan jual/beli. */
const nilaiUtama = (t: TransaksiSaham) => Number(t.totalHargaDalamLot) || Number(t.wd) || 0;

/** Riwayat transaksi saham + total per jenis (chip). arah: jenis → 'Masuk' / 'Keluar' / '' */
export function RiwayatSaham({ daftar, arah }: { daftar: TransaksiSaham[] | null; arah: Record<string, string> }) {
  const tahunIni = String(new Date().getFullYear());
  const total: Record<string, number> = {};
  for (const t of daftar || []) {
    const j = t.jenis || 'Lainnya';
    total[j] = (total[j] || 0) + nilaiUtama(t);
  }

  return (
    <div className="panel">
      <h2>Riwayat transaksi saham</h2>
      <p className="sub">{!daftar ? 'Memuat…' : daftar.length ? daftar.length + ' transaksi' : ''}</p>
      {Object.keys(total).length > 0 && (
        <div className="chip">
          {Object.keys(total).map((j) => (
            <span key={j}>
              {j} <b>{tanda(arah[j] || '') + rp(total[j])}</b>
            </span>
          ))}
        </div>
      )}
      {daftar && !daftar.length && <p className="kosong">Belum ada transaksi saham.</p>}
      {daftar && daftar.length > 0 && (
        <ul className="daftar-log">
          {daftar.map((t, i) => {
            const a = arah[t.jenis] || '';
            const lot = Number(t.satuanLot) || 0;
            const harga = Number(t.hargaPerLembar) || 0;
            return (
              <li key={i} className="log-item">
                <div className="log-kiri">
                  {t.jenisSaham ? t.jenisSaham + ' · ' : ''}
                  <span className={'st-jenis' + (a === 'Masuk' ? ' plus' : a === 'Keluar' ? ' minus' : '')}>{t.jenis || '-'}</span>
                  <small>{[tanggalPendek(t.tanggal, tahunIni), lot && harga ? angka(lot) + ' lot × ' + rp(harga) : '', t.rekeningDanaNasabah].filter(Boolean).join(' · ')}</small>
                </div>
                <div className="log-kanan">
                  <span className="log-nilai">{tanda(a) + rp(nilaiUtama(t))}</span>
                  {Number(t.ppn) > 0 && <small className="log-kecil">PPN {rp(t.ppn)}</small>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
