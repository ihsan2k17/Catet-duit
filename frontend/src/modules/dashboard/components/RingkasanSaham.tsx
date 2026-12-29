import { angka, rp } from '@/shared/utils/format';
import { NavPeriode } from '@/shared/ui/NavPeriode';
import { KerangkaMuat } from './RingkasanTransaksi';
import { dashboardService } from '../dashboard.service';
import { useRingkasan } from '../hooks/useRingkasan';
import type { DataSaham, PropsBagian } from '../dashboard.types';

/**
 * Ringkasan saham: KPI periode + card per kode saham (lot yang masih dipegang, semua waktu).
 * Cuma muncul kalau user punya riwayat transaksi saham.
 */
export function RingkasanSaham({ mode, periode, onGeser, onData }: Omit<PropsBagian<DataSaham>, 'onBuka'>) {
  const { data, memuat, error } = useRingkasan(dashboardService.saham, mode, periode, onData);

  // Belum ada riwayat → bagian ini nggak ditampilin sama sekali (kecuali ada error, biar kelihatan)
  if (!error && (!data || !data.adaRiwayat)) return null;
  const bisaMaju = !!data && !!periode && periode < data.sekarang[mode];
  const dipegang = data ? data.perJenis.filter((s) => s.totalLot >= 0) : [];

  return (
    <section className="dash-bagian" aria-labelledby="judulDashSaham" aria-busy={memuat}>
      <div className="dash-bagian-kepala">
        <h2 id="judulDashSaham">Ringkasan Saham</h2>
        <NavPeriode mode={mode} periode={periode} bisaMaju={bisaMaju} onGeser={onGeser} nama="ringkasan saham" />
      </div>

      {error && <p className="pesan" role="alert">{error}</p>}
      {data ? (
        <div className={'dash-isi' + (memuat ? ' memuat' : '')}>
          <div className="kpi">
            <div className="kpi-item">
              <span>Total penjualan saham</span>
              <b>{rp(data.totalPenjualan)}</b>
            </div>
            <div className="kpi-item">
              <span>Total pembelian saham</span>
              <b>{rp(data.totalPembelian)}</b>
            </div>
            <div className="kpi-item">
              <span>Jumlah transaksi</span>
              <b>{angka(data.jumlahTransaksi)}</b>
            </div>
          </div>

          <div className="panel">
            <h3>Shareholding</h3>
            <p className="sub">
              {dipegang.length ? dipegang.length + ' kode saham · ' : ''}Lot yang masih dipegang, semua waktu (nggak ikut periode).
            </p>
            {dipegang.length ? (
              <div className="kartu-grid">
                {dipegang.map((s) => (
                  <div key={s.jenisSaham} className="kpi-item">
                    <span>{s.jenisSaham}</span>
                    <b>{angka(s.totalLot)} lot</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="kosong">{data.perJenis.length ? 'Belum ada saham yang dipegang.' : 'Belum ada kode saham.'}</p>
            )}
          </div>
        </div>
      ) : (
        !error && <KerangkaMuat />
      )}
    </section>
  );
}
