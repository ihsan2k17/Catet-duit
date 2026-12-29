import { useRef, useState, type FormEvent } from 'react';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { TabelPanjang } from '@/shared/ui/TabelPanjang';
import { bacaDesimal, desimal, rp } from '@/shared/utils/format';
import { DCA_MAKS_BULAN } from '../analisa.menu';
import { analisaService } from '../analisa.service';
import type { BulanDca, PeriodeDca } from '../analisa.types';
import { InputBulan } from '../components/InputBulan';
import { InputPersen } from '../components/InputPersen';
import { useHitung } from '../hooks/useHitung';
import { dariNomor, keNomor, keYyyyMm, labelBulan, nomorBulanIni, type NilaiBulan } from '../utils/bulan';
import '../analisa.css';

/** 1 baris periode di form. investasi null = belum diisi (beda sama 0). */
interface BarisPeriode {
  id: number;
  mulai: NilaiBulan;
  selesai: NilaiBulan;
  investasi: number | null;
}
interface Isian {
  persen: number;
  periode: PeriodeDca[];
}

/**
 * Simulasi DCA: perkiraan hasil investasi rutin tiap bulan dengan bunga majemuk.
 * Nominal per bulan bisa beda tiap periode; bulan di luar periode = nggak setor tapi saldo tetap berbunga.
 */
export default function SimulasiDcaPage() {
  const idBerikut = useRef(2);
  const [persen, setPersen] = useState('');
  const [daftar, setDaftar] = useState<BarisPeriode[]>(() => [
    { id: 1, mulai: dariNomor(nomorBulanIni()), selesai: dariNomor(nomorBulanIni() + 11), investasi: null },
  ]);
  const h = useHitung<BulanDca[], Isian>();

  function ubahBaris(id: number, ubahan: Partial<BarisPeriode>) {
    setDaftar((d) => d.map((b) => (b.id === id ? { ...b, ...ubahan } : b)));
    h.tandaiBerubah();
  }

  /** Tambah periode: lanjut dari bulan setelah periode terakhir, 3 bulan, nominal sama. */
  function tambah() {
    const terakhir = daftar[daftar.length - 1];
    const selesai = terakhir ? keNomor(terakhir.selesai) : null;
    const awal = selesai !== null ? selesai + 1 : nomorBulanIni();
    const id = idBerikut.current++;
    setDaftar((d) => [...d, { id, mulai: dariNomor(awal), selesai: dariNomor(awal + 2), investasi: terakhir ? terakhir.investasi : null }]);
    h.tandaiBerubah();
    requestAnimationFrame(() => document.getElementById('dcaUang' + id)?.focus());
  }

  function hapus(id: number) {
    setDaftar((d) => d.filter((b) => b.id !== id));
    h.tandaiBerubah();
  }

  /** Baca & cek semua isian → yang siap dikirim ke server. Salah → throw Error (pesannya ditampilin). */
  function bacaIsian(): Isian {
    const p = bacaDesimal(persen);
    if (p === null) throw new Error('Isi perkiraan return per tahun, mis. 6 atau 6,32.');
    if (p < -99 || p > 100) throw new Error('Return per tahun harus antara -99% sampai 100%.');

    const periode = daftar.map((b, i) => {
      const n = i + 1;
      const mulai = keNomor(b.mulai);
      const selesai = keNomor(b.selesai);
      if (mulai === null) throw new Error('Periode ' + n + ': tahun mulai harus 4 angka, mis. 2026.');
      if (selesai === null) throw new Error('Periode ' + n + ': tahun selesai harus 4 angka, mis. 2026.');
      if (selesai < mulai) throw new Error('Periode ' + n + ': bulan selesai lebih awal dari bulan mulai.');
      if (b.investasi === null) throw new Error('Periode ' + n + ': isi investasi per bulan (boleh 0).');
      return { n, mulai, selesai, investasi: b.investasi };
    });
    if (!periode.some((x) => x.investasi > 0)) throw new Error('Minimal 1 periode yang investasinya lebih dari 0.');

    // Nggak boleh ada bulan yang masuk 2 periode
    const urut = periode.slice().sort((a, b) => a.mulai - b.mulai);
    for (let i = 1; i < urut.length; i++) {
      if (urut[i].mulai <= urut[i - 1].selesai) throw new Error('Periode ' + urut[i - 1].n + ' dan periode ' + urut[i].n + ' ada bulan yang dobel.');
    }
    if (urut[urut.length - 1].selesai - urut[0].mulai + 1 > DCA_MAKS_BULAN) {
      throw new Error('Maksimal ' + DCA_MAKS_BULAN + ' bulan (50 tahun) dari periode pertama sampai terakhir.');
    }
    return { persen: p, periode: periode.map((x) => ({ startDate: keYyyyMm(x.mulai), endDate: keYyyyMm(x.selesai), investment: x.investasi })) };
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    h.hitung(bacaIsian, (isian) => analisaService.dca(isian.periode, isian.persen));
  }

  return (
    <div className="analisa">
      <form className="panel" onSubmit={kirim} noValidate>
        <h1>Simulasi DCA</h1>
        <p className="sub">Perkiraan hasil investasi rutin tiap bulan dengan bunga majemuk. Nominal per bulan bisa beda tiap periode.</p>

        <label htmlFor="dcaPersen">Perkiraan return per tahun (%)</label>
        <InputPersen id="dcaPersen" className="isian-pendek" placeholder="Mis. 6 atau 6,32" value={persen} onNilai={(t) => { setPersen(t); h.tandaiBerubah(); }} />

        <h2 className="analisa-judul">Periode investasi</h2>
        <p className="analisa-ket">Bulan yang nggak masuk periode mana pun dianggap nggak setor, tapi saldonya tetap berbunga.</p>
        {daftar.map((b, i) => (
          <div key={b.id} className="kotak-baris">
            <div className="kotak-baris-kepala">
              <b>Periode {i + 1}</b>
              {daftar.length > 1 && (
                <button type="button" className="tombol-mini hapus" aria-label={'Hapus periode ' + (i + 1)} onClick={() => hapus(b.id)}>
                  Hapus
                </button>
              )}
            </div>
            <div className="dca-isi">
              <div>
                <span className="label-kecil">Mulai</span>
                <InputBulan label={'mulai periode ' + (i + 1)} value={b.mulai} onChange={(v) => ubahBaris(b.id, { mulai: v })} />
              </div>
              <div>
                <span className="label-kecil">Selesai</span>
                <InputBulan label={'selesai periode ' + (i + 1)} value={b.selesai} onChange={(v) => ubahBaris(b.id, { selesai: v })} />
              </div>
              <div className="dca-uang">
                <span className="label-kecil">Investasi per bulan</span>
                <InputRupiah
                  id={'dcaUang' + b.id}
                  aria-label={'Investasi per bulan periode ' + (i + 1)}
                  maxLength={18}
                  placeholder="1.000.000"
                  value={b.investasi}
                  onNilai={(n) => ubahBaris(b.id, { investasi: n })}
                />
              </div>
            </div>
          </div>
        ))}
        <button type="button" className="tombol kecil" onClick={tambah}>
          + Tambah periode
        </button>

        <p className={'pesan ' + h.pesan.jenis} role="alert">
          {h.pesan.teks}
        </p>
        <button type="submit" className="tombol tombol-utama tombol-hitung" disabled={h.sibuk}>
          {h.sibuk ? 'Ngitung…' : 'Hitung'}
        </button>
      </form>

      {h.hasil && (
        <div ref={h.refHasil} className="analisa-hasil">
          <HasilDca rincian={h.hasil.data} persen={h.hasil.isian.persen} />
        </div>
      )}
    </div>
  );
}

function HasilDca({ rincian, persen }: { rincian: BulanDca[]; persen: number }) {
  const akhir = rincian[rincian.length - 1];
  const bolong = rincian.filter((r) => r.bolong).length;
  return (
    <>
      <div className="kpi">
        <div className="kpi-item utama">
          <span>Perkiraan saldo akhir</span>
          <b>{rp(akhir.rincianData)}</b>
          <small>
            {labelBulan(rincian[0].periode)} – {labelBulan(akhir.periode)} · {rincian.length} bulan
            {bolong > 0 && ' (' + bolong + ' bulan nggak setor)'}
          </small>
        </div>
        <div className="kpi-item">
          <span>Total setoran</span>
          <b>{rp(akhir.totalInvestment)}</b>
        </div>
        <div className="kpi-item">
          <span>Total bunga</span>
          <b>{rp(akhir.totalBunga)}</b>
        </div>
      </div>
      <div className="panel">
        <h2 className="analisa-judul">Rincian per bulan</h2>
        <p className="analisa-ket">
          Return {desimal(persen)}% per tahun ≈ {desimal(akhir.percentaseMonthly)}% per bulan. Setor di awal bulan, terus saldo + setoran dapet bunga sebulan.
        </p>
        <TabelPanjang
          kolom={['Bulan ke', 'Periode', 'Setoran', 'Bunga', 'Saldo', 'Total bunga']}
          data={rincian}
          satuan="bulan"
          baris={(r) => (
            <tr key={r.id} className={r.bolong ? 'bolong' : undefined}>
              <td>{r.id}</td>
              <td>
                {labelBulan(r.periode)}
                {r.bolong && <small> · nggak setor</small>}
              </td>
              <td>{r.bolong ? '–' : rp(r.investment)}</td>
              <td>{rp(r.bunga)}</td>
              <td>{rp(r.rincianData)}</td>
              <td>{rp(r.totalBunga)}</td>
            </tr>
          )}
        />
      </div>
    </>
  );
}
