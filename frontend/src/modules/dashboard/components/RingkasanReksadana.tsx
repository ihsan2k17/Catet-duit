import { useState } from 'react';
import { desimal, rp } from '@/shared/utils/format';
import { labelPendek } from '@/shared/utils/periode';
import { Modal } from '@/shared/ui/Modal';
import { NavPeriode } from '@/shared/ui/NavPeriode';
import { KerangkaMuat } from './RingkasanTransaksi';
import { dashboardService } from '../dashboard.service';
import { useRingkasan } from '../hooks/useRingkasan';
import type { DataReksadana, KelompokModal, LogReksadana, PropsBagian, RekapReksadana } from '../dashboard.types';

/**
 * Ringkasan reksadana: KPI + log per periode, terus modal yang masih ketanam (semua waktu)
 * per portfolio (bisa diklik → popup isi produknya) dan per jenis reksadana.
 * Cuma muncul kalau user punya riwayat transaksi reksadana.
 */
export function RingkasanReksadana({ mode, periode, onGeser, onBuka, onData }: PropsBagian<DataReksadana>) {
  const { data, memuat, error } = useRingkasan(dashboardService.reksadana, mode, periode, onData);
  const [portfolioDibuka, setPortfolioDibuka] = useState<KelompokModal | null>(null);

  if (!error && (!data || !data.adaRiwayat)) return null;
  const bisaMaju = !!data && !!periode && periode < data.sekarang[mode];

  return (
    <section className="dash-bagian" aria-labelledby="judulDashReksadana" aria-busy={memuat}>
      <div className="dash-bagian-kepala">
        <h2 id="judulDashReksadana">Ringkasan Reksadana</h2>
        <NavPeriode mode={mode} periode={periode} bisaMaju={bisaMaju} onGeser={onGeser} nama="ringkasan reksadana" />
      </div>

      {error && <p className="pesan" role="alert">{error}</p>}
      {data ? (
        <div className={'dash-isi' + (memuat ? ' memuat' : '')}>
          <div className="kpi">
            <div className="kpi-item">
              <span>Total penjualan reksadana</span>
              <b>{rp(data.totalPenjualan)}</b>
            </div>
            <div className="kpi-item">
              <span>Total pembelian reksadana</span>
              <b>{rp(data.totalPembelian)}</b>
            </div>
            <div className="kpi-item">
              <span>Jumlah transaksi</span>
              <b>{data.jumlahTransaksi}</b>
            </div>
          </div>

          <div className="panel">
            <h3>{data.mode === 'harian' ? 'Log transaksi' : data.mode === 'bulanan' ? 'Pembelian & penjualan per hari' : 'Pembelian & penjualan per bulan'}</h3>
            <p className="sub">{data.jumlahTransaksi ? data.jumlahTransaksi + ' transaksi' : ''}</p>
            <LogReksadanaDaftar data={data} onBuka={onBuka} />
          </div>

          <div className="dash-grid">
            <div className="panel">
              <h3>Modal per portfolio</h3>
              <p className="sub">
                Total {rp(data.totalModal)} masih ketanam di unit yang belum dijual (pakai rata-rata harga beli). Semua waktu, nggak ikut periode.
              </p>
              <KartuModal daftar={data.perPortfolio} onKlik={setPortfolioDibuka} />
            </div>
            <div className="panel">
              <h3>Modal per jenis reksadana</h3>
              <p className="sub">Gabungan semua portfolio.</p>
              <KartuModal daftar={data.perJenis} />
            </div>
          </div>
        </div>
      ) : (
        !error && <KerangkaMuat />
      )}

      {portfolioDibuka && data && (
        <IsiPortfolio portfolio={portfolioDibuka} data={data} onTutup={() => setPortfolioDibuka(null)} />
      )}
    </section>
  );
}

/**
 * Log reksadana. Harian: 1 baris = 1 transaksi.
 * Bulanan / Tahunan: 1 baris = 1 hari / 1 bulan, bisa diklik buat rinciannya.
 */
function LogReksadanaDaftar({ data, onBuka }: { data: DataReksadana; onBuka: PropsBagian<DataReksadana>['onBuka'] }) {
  if (data.mode === 'harian') {
    const log = data.log as LogReksadana[];
    if (!log.length) return <p className="kosong">Belum ada transaksi reksadana di hari ini.</p>;
    return (
      <ul className="daftar-log">
        {log.map((t, i) => (
          <li key={i} className="log-item" title={t.jenisTransaksi + (t.nav ? '\nNAV ' + desimal(t.nav) : '')}>
            <div className="log-kiri">
              {t.produkReksadana || t.jenisTransaksi}
              <small>{t.jenisTransaksi + ' · ' + t.portfolio + ' · ' + desimal(t.jumlahUnit) + '\u00a0unit'}</small>
            </div>
            <span className="log-nilai">{rp(t.jumlahUang)}</span>
          </li>
        ))}
      </ul>
    );
  }

  const log = data.log as RekapReksadana[];
  if (!log.length) return <p className="kosong">Belum ada transaksi reksadana di periode ini.</p>;
  const perHari = data.mode === 'bulanan';
  return (
    <ul className="daftar-log">
      {log.map((r) => (
        <li key={r.periode}>
          <button type="button" className="log-item bisa-klik" title="Klik buat rinciannya" onClick={() => onBuka(perHari ? 'harian' : 'bulanan', r.periode)}>
            <div className="log-kiri">
              {labelPendek(r.periode)}
              <small>{r.jumlah} transaksi</small>
            </div>
            <div className="log-kanan">
              {r.pembelian > 0 && <span className="log-nilai">Beli {rp(r.pembelian)}</span>}
              {r.penjualan > 0 && <span className="log-nilai">Jual {rp(r.penjualan)}</span>}
              {r.pembelian === 0 && r.penjualan === 0 && <span className="log-nilai">–</span>}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Card modal: 1 card = 1 portfolio / 1 jenis. onKlik ada → card jadi tombol. */
function KartuModal({ daftar, onKlik }: { daftar: KelompokModal[]; onKlik?: (x: KelompokModal) => void }) {
  if (!daftar.length) return <p className="kosong">Semua unit udah dijual, nggak ada yang dipegang.</p>;
  return (
    <div className="kartu-grid">
      {daftar.map((x) => {
        const isi = (
          <>
            <span>{x.nama}</span>
            <b>{rp(x.modal)}</b>
            <small>{x.produk.length} produk{onKlik ? ' · lihat\u00a0isinya\u00a0›' : ''}</small>
          </>
        );
        const judul = x.nama + '\n' + x.produk.join('\n');
        return onKlik ? (
          <button key={x.nama} type="button" className="kpi-item bisa-klik" title={judul} onClick={() => onKlik(x)}>
            {isi}
          </button>
        ) : (
          <div key={x.nama} className="kpi-item" title={judul}>
            {isi}
          </div>
        );
      })}
    </div>
  );
}

/** Popup isi 1 portfolio: 1 card = 1 produk yang masih dipegang (udah urut modal terbesar dari server). */
function IsiPortfolio({ portfolio, data, onTutup }: { portfolio: KelompokModal; data: DataReksadana; onTutup: () => void }) {
  const daftar = data.perProduk.filter((p) => p.portfolio === portfolio.nama);
  return (
    <Modal judul={portfolio.nama} sub={'Modal ' + rp(portfolio.modal) + ' · ' + daftar.length + ' produk'} onTutup={onTutup} lebar="lebar">
      <div className="kartu-grid">
        {daftar.map((p) => (
          <div key={p.produkReksadana} className="kpi-item">
            <span>{p.produkReksadana}</span>
            <b>{rp(p.modal)}</b>
            <small>{p.jenisReksadana}</small>
            <small>{desimal(p.unit)} unit</small>
            <small>Rata-rata beli {'Rp\u00a0' + desimal(p.hargaRataRata)}/unit</small>
            {p.keuntungan > 0 && <small className="plus">Untung dari jual +{rp(p.keuntungan)}</small>}
            {p.keuntungan < 0 && <small className="minus">Rugi dari jual −{rp(-p.keuntungan)}</small>}
            <small>{p.jumlahTransaksi} transaksi</small>
          </div>
        ))}
      </div>
    </Modal>
  );
}
