import { rp } from '@/shared/utils/format';
import { labelPendek, labelPeriode } from '@/shared/utils/periode';
import { BarisBatang } from '@/shared/ui/BarisBatang';
import { NavPeriode } from '@/shared/ui/NavPeriode';
import { dashboardService } from '../dashboard.service';
import { useRingkasan } from '../hooks/useRingkasan';
import type { DataTransaksi, LogTransaksi, PropsBagian, RekapTransaksi } from '../dashboard.types';

/** Ringkasan transaksi (pengeluaran / pemasukan): KPI, per kategori, log. */
export function RingkasanTransaksi({ mode, periode, onGeser, onBuka, onData }: PropsBagian<DataTransaksi>) {
  const { data, memuat, error } = useRingkasan(dashboardService.transaksi, mode, periode, onData);
  const bisaMaju = !!data && !!periode && periode < data.sekarang[mode];

  return (
    <section className="dash-bagian" aria-labelledby="judulDashTransaksi" aria-busy={memuat}>
      <div className="dash-bagian-kepala">
        <h2 id="judulDashTransaksi">Ringkasan Transaksi</h2>
        <NavPeriode mode={mode} periode={periode} bisaMaju={bisaMaju} onGeser={onGeser} nama="ringkasan transaksi" />
      </div>

      {error && <p className="pesan" role="alert">{error}</p>}
      {/* Pas pindah periode, data lama tetap kelihatan (agak pudar) sampai data baru dateng: layout nggak loncat */}
      {data ? (
        <div className={'dash-isi' + (memuat ? ' memuat' : '')}>
          <IsiTransaksi data={data} onBuka={onBuka} />
        </div>
      ) : (
        !error && <KerangkaMuat />
      )}
    </section>
  );
}

function IsiTransaksi({ data, onBuka }: { data: DataTransaksi; onBuka: PropsBagian<DataTransaksi>['onBuka'] }) {
  const sisa = data.totalMasuk - data.totalKeluar;
  return (
    <>
      <div className="kpi">
        <div className="kpi-item utama">
          <span>Pengeluaran</span>
          <b>{rp(data.totalKeluar)}</b>
        </div>
        <div className="kpi-item">
          <span>Pemasukan</span>
          <b>{rp(data.totalMasuk)}</b>
        </div>
        <div className="kpi-item">
          <span>Sisa (masuk − keluar)</span>
          <b className={sisa < 0 ? 'minus' : sisa > 0 ? 'plus' : ''}>{(sisa > 0 ? '+' : sisa < 0 ? '−' : '') + rp(Math.abs(sisa))}</b>
        </div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <h3>Pengeluaran per kategori</h3>
          <p className="sub">{data.perKategori.length ? data.perKategori.length + ' kategori' : ''}</p>
          <PerKategori data={data} />
        </div>
        <div className="panel">
          <h3>{data.mode === 'harian' ? 'Log transaksi' : data.mode === 'bulanan' ? 'Pengeluaran per hari' : 'Pengeluaran per bulan'}</h3>
          <p className="sub">{data.jumlahTransaksi ? data.jumlahTransaksi + ' transaksi' : ''}</p>
          <LogTransaksiDaftar data={data} onBuka={onBuka} />
        </div>
      </div>
    </>
  );
}

function PerKategori({ data }: { data: DataTransaksi }) {
  if (!data.perKategori.length) return <p className="kosong">Belum ada pengeluaran di periode ini.</p>;
  const maks = data.perKategori[0].total;
  return (
    <div className="daftar-batang">
      {data.perKategori.map((k) => (
        <BarisBatang
          key={k.kategori}
          nama={k.kategori}
          nilai={k.total}
          maks={maks}
          keterangan={k.kategori + ': ' + rp(k.total) + ' (' + Math.round((k.total / data.totalKeluar) * 100) + '% dari pengeluaran)'}
        />
      ))}
    </div>
  );
}

function LogTransaksiDaftar({ data, onBuka }: { data: DataTransaksi; onBuka: PropsBagian<DataTransaksi>['onBuka'] }) {
  if (data.mode === 'harian') {
    const log = data.log as LogTransaksi[];
    if (!log.length) return <p className="kosong">Belum ada transaksi di hari ini.</p>;
    return (
      <ul className="daftar-log">
        {log.map((t, i) => (
          <li key={i} className="log-item" title={t.tipe}>
            <div className="log-kiri">
              {t.keterangan || t.kategori}
              <small>{[t.kategori, t.akun].filter(Boolean).join(' · ')}</small>
            </div>
            <span className={'log-nilai ' + (t.tipe === 'Pemasukan' ? 'plus' : '')}>
              {(t.tipe === 'Pemasukan' ? '+' : '−') + rp(t.jumlah)}
            </span>
          </li>
        ))}
      </ul>
    );
  }

  const log = data.log as RekapTransaksi[];
  if (!log.length) return <p className="kosong">Belum ada transaksi di periode ini.</p>;
  const perHari = data.mode === 'bulanan';
  const maks = Math.max(...log.map((r) => r.keluar));
  return (
    <div className="daftar-batang">
      {log.map((r) => (
        <BarisBatang
          key={r.periode}
          nama={labelPendek(r.periode)}
          nilai={r.keluar}
          maks={maks}
          keterangan={
            labelPeriode(perHari ? 'harian' : 'bulanan', r.periode) +
            '\nPengeluaran: ' + rp(r.keluar) +
            (r.masuk ? '\nPemasukan: ' + rp(r.masuk) : '') +
            '\n' + r.jumlah + ' transaksi — klik buat rinciannya'
          }
          onClick={() => onBuka(perHari ? 'harian' : 'bulanan', r.periode)}
        />
      ))}
    </div>
  );
}

/** Kotak abu-abu pas data pertama belum dateng. */
export function KerangkaMuat() {
  return (
    <div className="kpi" aria-hidden="true">
      <div className="kpi-item utama kerangka-muat" />
      <div className="kpi-item kerangka-muat" />
      <div className="kpi-item kerangka-muat" />
    </div>
  );
}
