import { useState, type FormEvent } from 'react';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { TabelPanjang } from '@/shared/ui/TabelPanjang';
import { bacaDesimal, persen, rp } from '@/shared/utils/format';
import { BUNGA_TEBAKAN_AWAL, KKB_MAKS_TAHUN } from '../analisa.menu';
import { analisaService } from '../analisa.service';
import type { HasilKreditKendaraan } from '../analisa.types';
import { InputPersen } from '../components/InputPersen';
import { useHitung } from '../hooks/useHitung';
import { labelTanggal, tanggalBulanDepan } from '../utils/bulan';
import '../analisa.css';

interface Isian {
  harga: number;
  dp: number;
  cicilan: number;
  tenor: number;
  tanggal: string;
  manual: boolean; // cicilan diketik sendiri? (buat dibandingin sama perkiraan bunga)
  bunga: number | null;
}

/**
 * Cek bunga kredit kendaraan: dari cicilan yang ditawarin leasing → bunga flat & efektifnya berapa.
 * Cicilan otomatis ditebak dari "perkiraan bunga flat" sampai user ngetik cicilannya sendiri.
 */
export default function KreditKendaraanPage() {
  const [harga, setHarga] = useState<number | null>(null);
  const [dp, setDp] = useState<number | null>(null);
  const [tenor, setTenor] = useState(3);
  const [bungaTeks, setBungaTeks] = useState(String(BUNGA_TEBAKAN_AWAL).replace('.', ','));
  const [manual, setManual] = useState(false); // true = cicilan diketik sendiri (mis. angka dari leasing) → nggak ditimpa tebakan
  const [cicilanKetik, setCicilanKetik] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState(tanggalBulanDepan);
  const h = useHitung<HasilKreditKendaraan, Isian>();

  const bunga = bacaDesimal(bungaTeks);

  /** Tebakan cicilan cara flat: (pokok + pokok × bunga × tenor) ÷ jumlah bulan. Isian belum lengkap → null. */
  function tebakCicilan(): number | null {
    if (!harga || bunga === null || bunga < 0 || bunga > 100 || (dp || 0) >= harga) return null;
    const pokok = harga - (dp || 0);
    return Math.round((pokok + pokok * (bunga / 100) * tenor) / (tenor * 12));
  }
  const tebakan = tebakCicilan();
  const cicilan = manual ? cicilanKetik : tebakan;

  function ubah<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      h.tandaiBerubah();
    };
  }

  function bacaIsian(): Isian {
    if (!harga) throw new Error('Isi harga kendaraan.');
    if (dp === null) throw new Error('Isi uang muka (boleh 0).');
    if (dp >= harga) throw new Error('Uang muka harus lebih kecil dari harga kendaraan.');
    if (!cicilan) throw new Error('Isi cicilan per bulan.');
    if (!tanggal) throw new Error('Isi tanggal jatuh tempo cicilan pertama.');
    if (cicilan * tenor * 12 < harga - dp) throw new Error('Cicilan × tenor lebih kecil dari pokok pinjaman. Cek lagi angkanya.');
    return { harga, dp, cicilan, tenor, tanggal, manual, bunga };
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    h.hitung(bacaIsian, (x) => analisaService.kreditKendaraan(x.harga, x.dp, x.cicilan, x.tenor, x.tanggal));
  }

  return (
    <div className="analisa">
      <form className="panel" onSubmit={kirim} noValidate>
        <h1>Cek Bunga Kredit Kendaraan</h1>
        <p className="sub">Masukin cicilan yang ditawarin leasing, kelihatan bunganya berapa. Angkanya perkiraan, belum termasuk asuransi &amp; biaya admin.</p>

        <div className="form-grid">
          <div>
            <label htmlFor="kkbHarga">Harga kendaraan (OTR)</label>
            <InputRupiah id="kkbHarga" maxLength={18} placeholder="250.000.000" value={harga} onNilai={ubah(setHarga)} />
          </div>
          <div>
            <label htmlFor="kkbDp">Uang muka (DP)</label>
            <InputRupiah id="kkbDp" maxLength={18} placeholder="50.000.000" value={dp} onNilai={ubah(setDp)} />
            <small className="bantu">{harga && dp !== null && dp < harga ? persen((dp / harga) * 100) + ' dari harga' : ''}</small>
          </div>
          <div>
            <label htmlFor="kkbTenor">Tenor</label>
            <select id="kkbTenor" value={tenor} onChange={(e) => ubah(setTenor)(Number(e.target.value))}>
              {Array.from({ length: KKB_MAKS_TAHUN }, (_, i) => i + 1).map((t) => (
                <option key={t} value={t}>
                  {t} tahun ({t * 12} bulan)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="kkbBunga">Perkiraan bunga flat (% per tahun)</label>
            <InputPersen id="kkbBunga" placeholder="Mis. 5 atau 5,5" value={bungaTeks} onNilai={ubah(setBungaTeks)} />
            <small className="bantu">Cuma dipakai buat nebak cicilan di bawah.</small>
          </div>
          <div>
            <label htmlFor="kkbCicilan">Cicilan per bulan</label>
            <InputRupiah id="kkbCicilan" maxLength={18} placeholder="6.000.000" value={cicilan} onNilai={(n) => {
                setManual(true);
                ubah(setCicilanKetik)(n);
              }}
            />
            <small className="bantu">
              {!manual && tebakan !== null && 'Tebakan dari bunga ' + persen(bunga!) + '. Ganti pakai angka dari leasing.'}
              {manual && 'Angka dari lu. '}
              {manual && tebakan !== null && (
                <button type="button" className="tombol-link" onClick={() => ubah(setManual)(false)}>
                  Pakai tebakan ({rp(tebakan)})
                </button>
              )}
            </small>
          </div>
          <div>
            <label htmlFor="kkbTanggal">Jatuh tempo cicilan pertama</label>
            <input id="kkbTanggal" type="date" value={tanggal} onChange={(e) => ubah(setTanggal)(e.target.value)} />
          </div>
        </div>

        <p className={'pesan ' + h.pesan.jenis} role="alert">
          {h.pesan.teks}
        </p>
        <button type="submit" className="tombol tombol-utama tombol-hitung" disabled={h.sibuk}>
          {h.sibuk ? 'Ngitung…' : 'Hitung'}
        </button>
      </form>

      {h.hasil && (
        <div ref={h.refHasil} className="analisa-hasil">
          <HasilKkb r={h.hasil.data} isian={h.hasil.isian} />
        </div>
      )}
    </div>
  );
}

function HasilKkb({ r, isian }: { r: HasilKreditKendaraan; isian: Isian }) {
  // Cicilan dari leasing (diketik sendiri) vs perkiraan bunga lu: selisih total bunganya berapa
  const adaBanding = isian.manual && isian.bunga !== null && isian.bunga >= 0;
  const selisih = adaBanding ? Math.round(r.totalInterest - r.loanAmount * (isian.bunga! / 100) * isian.tenor) : 0;
  return (
    <>
      <div className="kpi">
        <div className="kpi-item utama">
          <span>Bunga flat per tahun</span>
          <b>{persen(r.percentageYear)}</b>
          <small>
            ≈ {persen(r.percentageMonthly)} per bulan · bunga efektif ≈ {persen(r.effectivePercentageYear)} per tahun
          </small>
        </div>
        <div className="kpi-item">
          <span>Total bunga</span>
          <b>{rp(r.totalInterest)}</b>
        </div>
        <div className="kpi-item">
          <span>Total dibayar ke leasing</span>
          <b>{rp(r.bankPaid)}</b>
        </div>
      </div>

      <div className="panel">
        <h2 className="analisa-judul">Ringkasan</h2>
        <dl className="ringkas">
          <dt>Pokok pinjaman (harga − DP)</dt>
          <dd>{rp(r.loanAmount)}</dd>
          <dt>Isi cicilan per bulan</dt>
          <dd>
            {rp(isian.cicilan)}
            <small>
              {rp(r.principalMonthly)} pokok + {rp(r.interestMonthly)} bunga
            </small>
          </dd>
          <dt>Total uang keluar (DP + semua cicilan)</dt>
          <dd>{rp(isian.dp + r.bankPaid)}</dd>
          <dt>Jatuh tempo</dt>
          <dd>
            {labelTanggal(r.firstDueDate)} – {labelTanggal(r.lastDueDate)}
            <small>{r.rincian.length} kali cicilan</small>
          </dd>
          {adaBanding && (
            <>
              <dt>Dibanding perkiraan bunga lu</dt>
              <dd>
                {selisih > 0 ? rp(selisih) + ' lebih mahal' : selisih < 0 ? rp(-selisih) + ' lebih murah' : 'Sama aja'}
                <small>
                  Bunga {persen(r.percentageYear)} vs perkiraan {persen(isian.bunga!)} per tahun
                </small>
              </dd>
            </>
          )}
        </dl>
        <p className="analisa-ket catatan">
          Bunga flat dihitung dari pokok awal terus sampai lunas, padahal pokoknya makin kecil tiap bulan. Bunga efektif itu kalau dihitung kayak bunga bank (dari sisa
          pokok), angkanya biasanya hampir 2× bunga flat.
        </p>
      </div>

      <div className="panel">
        <h2 className="analisa-judul">Jadwal cicilan</h2>
        <TabelPanjang
          kolom={['Cicilan ke', 'Jatuh tempo', 'Cicilan', 'Udah dibayar', 'Sisa']}
          data={r.rincian}
          satuan="bulan"
          baris={(x) => (
            <tr key={x.id}>
              <td>{x.id}</td>
              <td>{labelTanggal(x.dueDate)}</td>
              <td>{rp(x.monthPayment)}</td>
              <td>{rp(x.currentInstallment)}</td>
              <td>{rp(x.remaining)}</td>
            </tr>
          )}
        />
      </div>
    </>
  );
}
