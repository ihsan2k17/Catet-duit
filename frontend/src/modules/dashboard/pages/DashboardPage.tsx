import { useRef, useState } from 'react';
import { useSesi } from '@/shared/auth/SesiContext';
import { geserPeriode, NAMA_MODE, periodeUntukMode, type Mode, type Sekarang } from '@/shared/utils/periode';
import { RingkasanReksadana } from '../components/RingkasanReksadana';
import { RingkasanSaham } from '../components/RingkasanSaham';
import { RingkasanTransaksi } from '../components/RingkasanTransaksi';
import type { DataPeriode } from '../dashboard.types';
import '../dashboard.css';

type Bagian = 'transaksi' | 'saham' | 'reksadana';
type DaftarPeriode = Record<Bagian, string | null>;

const SEMUA_MODE: Mode[] = ['harian', 'bulanan', 'tahunan'];

/**
 * Dashboard. Mode (Harian / Bulanan / Tahunan) dipakai bareng semua ringkasan,
 * tapi periode ‹ › tiap ringkasan jalan sendiri-sendiri.
 * Periode null = belum tahu → server yang milih (hari / bulan / tahun ini).
 * Halaman ini dibikin ulang tiap dibuka dari menu, jadi selalu mulai dari Harian, hari ini.
 */
export default function Dashboard() {
  const { user } = useSesi();
  const [mode, setMode] = useState<Mode>('harian');
  const [periode, setPeriode] = useState<DaftarPeriode>({ transaksi: null, saham: null, reksadana: null });
  const sekarang = useRef<Sekarang | null>(null);

  /** Ganti mode: periode tiap ringkasan nyesuaiin (17 Des 2026 → Desember 2026 → 2026). */
  function gantiMode(baru: Mode, tujuan?: Partial<DaftarPeriode>) {
    const kini = sekarang.current;
    setPeriode((p) => ({
      transaksi: tujuan?.transaksi ?? periodeUntukMode(p.transaksi, baru, kini),
      saham: tujuan?.saham ?? periodeUntukMode(p.saham, baru, kini),
      reksadana: tujuan?.reksadana ?? periodeUntukMode(p.reksadana, baru, kini),
    }));
    setMode(baru);
  }

  /** Klik baris rekap (mis. 1 hari di mode bulanan) → buka rincian periode itu di ringkasan yang sama. */
  function buka(bagian: Bagian, modeBaru: Mode, p: string) {
    if (modeBaru !== mode) gantiMode(modeBaru, { [bagian]: p });
    else setPeriode((lama) => ({ ...lama, [bagian]: p }));
  }

  function geser(bagian: Bagian, arah: number) {
    setPeriode((lama) => {
      const p = lama[bagian];
      return p ? { ...lama, [bagian]: geserPeriode(mode, p, arah) } : lama;
    });
  }

  /** Data dateng: simpen periode yang dipakai server (kalau tadinya null) + "sekarang" buat ganti mode. */
  function terima(bagian: Bagian, res: DataPeriode) {
    sekarang.current = res.sekarang;
    if (res.mode !== mode) return;
    setPeriode((lama) => (lama[bagian] === res.periode ? lama : { ...lama, [bagian]: res.periode }));
  }

  return (
    <div className="dash">
      <div className="kepala-halaman">
        <div>
          <h1 className="sama-bar">Dashboard</h1>
          <p className="sub">Login sebagai {user.email}</p>
        </div>
        <div className="segmen" role="group" aria-label="Rentang ringkasan">
          {SEMUA_MODE.map((m) => (
            <button key={m} type="button" className={m === mode ? 'aktif' : ''} aria-pressed={m === mode} onClick={() => m !== mode && gantiMode(m)}>
              {NAMA_MODE[m]}
            </button>
          ))}
        </div>
      </div>

      <RingkasanTransaksi
        mode={mode}
        periode={periode.transaksi}
        onGeser={(arah) => geser('transaksi', arah)}
        onBuka={(m, p) => buka('transaksi', m, p)}
        onData={(res) => terima('transaksi', res)}
      />
      <RingkasanSaham mode={mode} periode={periode.saham} onGeser={(arah) => geser('saham', arah)} onData={(res) => terima('saham', res)} />
      <RingkasanReksadana
        mode={mode}
        periode={periode.reksadana}
        onGeser={(arah) => geser('reksadana', arah)}
        onBuka={(m, p) => buka('reksadana', m, p)}
        onData={(res) => terima('reksadana', res)}
      />
    </div>
  );
}
