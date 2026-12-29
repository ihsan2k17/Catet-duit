import { useRef, useState, type FormEvent } from 'react';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { KartuPilihan } from '@/shared/ui/KartuPilihan';
import { TabelPanjang } from '@/shared/ui/TabelPanjang';
import { bacaDesimal, persen, rp } from '@/shared/utils/format';
import { BUNGA_SUBSIDI_AWAL, KPR_MAKS_TAHUN, SKEMA_KPR, TENOR_AWAL_INHOUSE, TENOR_AWAL_KPR, type SkemaKpr } from '../analisa.menu';
import { analisaService } from '../analisa.service';
import type { FaseKpr, HasilKpr, ParamKpr } from '../analisa.types';
import { InputBulan } from '../components/InputBulan';
import { InputPersen } from '../components/InputPersen';
import { useHitung } from '../hooks/useHitung';
import { dariNomor, keNomor, keYyyyMm, labelBulan, nomorBulanIni, type NilaiBulan } from '../utils/bulan';
import '../analisa.css';

/** 1 jenjang bunga fixed (konvensional): "Tahun X – [sampai] bunga [rate] %" */
interface Jenjang {
  id: number;
  sampai: string;
  rate: string;
}
interface Isian {
  params: ParamKpr;
  dp: number;
}

/**
 * Simulasi KPR. Langkah 1: pilih skema. Langkah 2: isian skema itu → cicilan, fase bunga, jadwal per bulan.
 * Harga, DP, tenor & bulan mulai nggak dihapus pas ganti skema (biar gampang bandingin).
 */
export default function SimulasiKprPage() {
  const idBerikut = useRef(1);
  const [skema, setSkema] = useState<SkemaKpr | null>(null);
  const [harga, setHarga] = useState<number | null>(null);
  const [dp, setDp] = useState<number | null>(null);
  const [tenor, setTenor] = useState(TENOR_AWAL_KPR);
  const [tenorDiubah, setTenorDiubah] = useState(false); // belum diubah sendiri → tenor ikut skema
  const [mulai, setMulai] = useState<NilaiBulan>(() => dariNomor(nomorBulanIni() + 1));
  const [jenjang, setJenjang] = useState<Jenjang[]>([]);
  const [floating, setFloating] = useState('');
  const [margin, setMargin] = useState('');
  const [bungaSubsidi, setBungaSubsidi] = useState('');
  const [bungaFlat, setBungaFlat] = useState('');
  const h = useHitung<HasilKpr, Isian>();

  function ubah<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v);
      h.tandaiBerubah();
    };
  }

  function pilihSkema(s: SkemaKpr) {
    setSkema(s);
    if (!tenorDiubah) setTenor(s.key === 'inhouse' ? TENOR_AWAL_INHOUSE : TENOR_AWAL_KPR);
    if (s.key === 'konvensional' && !jenjang.length) setJenjang([{ id: idBerikut.current++, sampai: '3', rate: '' }]);
    if (s.key === 'subsidi' && !bungaSubsidi.trim()) setBungaSubsidi(String(BUNGA_SUBSIDI_AWAL));
    h.batal(); // hitungan skema sebelumnya dibuang
    window.scrollTo(0, 0);
  }

  /** Tahun terakhir masa fixed (dari jenjang yang valid). */
  const akhirFixed = jenjang.reduce((maks, j) => {
    const n = Number(j.sampai);
    return Number.isInteger(n) && n > maks ? n : maks;
  }, 0);

  /** Tulisan "Tahun X –" tiap jenjang: lanjut dari jenjang sebelumnya. */
  const dariTahun: number[] = [];
  jenjang.reduce((dari, j) => {
    dariTahun.push(dari);
    const n = Number(j.sampai);
    return Number.isInteger(n) && n >= dari ? n + 1 : dari;
  }, 1);

  function ubahJenjang(id: number, ubahan: Partial<Jenjang>) {
    setJenjang((d) => d.map((j) => (j.id === id ? { ...j, ...ubahan } : j)));
    h.tandaiBerubah();
  }
  function tambahJenjang() {
    const id = idBerikut.current++;
    setJenjang((d) => [...d, { id, sampai: String(Math.min(akhirFixed + 2, tenor)), rate: '' }]);
    h.tandaiBerubah();
    requestAnimationFrame(() => document.getElementById('kprRate' + id)?.focus());
  }

  /** Bunga dari kotak isian → angka (0–50). Salah → throw Error. */
  function bungaDari(teks: string, nama: string): number {
    const n = bacaDesimal(teks);
    if (n === null) throw new Error('Isi ' + nama + ', mis. 5 atau 7,5.');
    if (n < 0 || n > 50) throw new Error(nama.charAt(0).toUpperCase() + nama.slice(1) + ' harus antara 0% sampai 50%.');
    return n;
  }

  function bacaIsian(): Isian {
    const nomorMulai = keNomor(mulai);
    if (!harga) throw new Error('Isi harga rumah.');
    if (dp === null) throw new Error('Isi uang muka (boleh 0).');
    if (dp >= harga) throw new Error('Uang muka harus lebih kecil dari harga rumah.');
    if (nomorMulai === null) throw new Error('Tahun mulai cicilan harus 4 angka, mis. 2027.');
    const params: ParamKpr = { originalValue: harga, downPayment: dp, durationYear: tenor, startDate: keYyyyMm(nomorMulai) };

    if (skema!.key === 'konvensional') {
      let sebelum = 0;
      params.fixedRates = jenjang.map((j, i) => {
        const n = i + 1;
        const sampai = Number(j.sampai.trim());
        if (!/^\d+$/.test(j.sampai.trim()) || sampai <= sebelum) throw new Error('Jenjang ' + n + ': "sampai tahun ke" harus lebih besar dari ' + sebelum + '.');
        if (sampai > tenor) throw new Error('Jenjang ' + n + ': lewat dari tenor (' + tenor + ' tahun).');
        sebelum = sampai;
        return { toYear: sampai, rate: bungaDari(j.rate, 'bunga fixed jenjang ' + n) };
      });
      if (sebelum < tenor) params.floatingRate = bungaDari(floating, 'perkiraan bunga floating');
    }
    if (skema!.key === 'syariah') params.marginRate = bungaDari(margin, 'margin per tahun');
    if (skema!.key === 'subsidi') params.rate = bungaDari(bungaSubsidi, 'bunga per tahun');
    if (skema!.key === 'inhouse') params.flatRate = bungaDari(bungaFlat, 'bunga flat per tahun');
    return { params, dp };
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    const s = skema!.key;
    h.hitung(bacaIsian, (x) => analisaService.kpr(s, x.params));
  }

  // ---------- Langkah 1: pilih skema ----------
  if (!skema) {
    return (
      <div className="analisa">
        <div className="panel">
          <h1>Simulasi KPR</h1>
          <p className="sub">Perkiraan cicilan rumah. Pilih dulu skemanya:</p>
          <div className="kpr-skema">
            {SKEMA_KPR.map((s) => (
              <KartuPilihan key={s.key} ikon={s.ikon} judul={s.label} ket={s.ket} onClick={() => pilihSkema(s)} />
            ))}
          </div>
          <p className="analisa-ket catatan">Belum termasuk biaya di luar cicilan kayak BPHTB, AJB/notaris, provisi/administrasi, dan asuransi.</p>
        </div>
      </div>
    );
  }

  // ---------- Langkah 2: isian skema ----------
  const ketFloating = !akhirFixed
    ? ''
    : akhirFixed >= tenor
      ? 'Masa fixed udah nutup semua tenor, jadi nggak ada floating.'
      : 'Dipakai dari tahun ke-' + (akhirFixed + 1) + ' sampai lunas (tahun ke-' + tenor + ').';

  return (
    <div className="analisa">
      <form className="panel" onSubmit={kirim} noValidate>
        <div className="kpr-kepala">
          <div>
            <span className="label-skema">Skema</span>
            <h1>{skema.label}</h1>
          </div>
          <button type="button" className="tombol kecil" onClick={() => setSkema(null)}>
            Ganti skema
          </button>
        </div>
        <p className="sub">{skema.ket}</p>

        <div className="form-grid">
          <div>
            <label htmlFor="kprHarga">Harga rumah</label>
            <InputRupiah id="kprHarga" maxLength={18} placeholder="500.000.000" value={harga} onNilai={ubah(setHarga)} />
          </div>
          <div>
            <label htmlFor="kprDp">Uang muka (DP)</label>
            <InputRupiah id="kprDp" maxLength={18} placeholder="100.000.000" value={dp} onNilai={ubah(setDp)} />
            <small className="bantu">{harga && dp !== null && dp < harga ? persen((dp / harga) * 100) + ' dari harga' : ''}</small>
          </div>
          <div>
            <label htmlFor="kprTenor">Tenor</label>
            <select
              id="kprTenor"
              value={tenor}
              onChange={(e) => {
                setTenorDiubah(true);
                ubah(setTenor)(Number(e.target.value));
              }}
            >
              {Array.from({ length: KPR_MAKS_TAHUN }, (_, i) => i + 1).map((t) => (
                <option key={t} value={t}>
                  {t} tahun
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="label-isian">Mulai cicilan</span>
            <InputBulan label="mulai cicilan" value={mulai} onChange={ubah(setMulai)} />
          </div>
        </div>

        {skema.key === 'konvensional' && (
          <div>
            <h2 className="analisa-judul">Bunga fixed</h2>
            <p className="analisa-ket">Bisa berjenjang, mis. tahun 1–2 sekian %, terus tahun 3–5 sekian %. Angkanya lihat di brosur bank.</p>
            {jenjang.map((j, i) => (
              <div key={j.id} className="kpr-jenjang">
                <b>Tahun {dariTahun[i]} –</b>
                <input
                  className="kpr-sampai"
                  aria-label={'Jenjang ' + (i + 1) + ': sampai tahun ke'}
                  inputMode="numeric"
                  maxLength={2}
                  autoComplete="off"
                  value={j.sampai}
                  onChange={(e) => ubahJenjang(j.id, { sampai: e.target.value.replace(/\D/g, '') })}
                />
                <span>bunga</span>
                <InputPersen
                  id={'kprRate' + j.id}
                  tandaPersen
                  className="kpr-rate"
                  aria-label={'Jenjang ' + (i + 1) + ': bunga fixed (%)'}
                  placeholder="5"
                  value={j.rate}
                  onNilai={(t) => ubahJenjang(j.id, { rate: t })}
                />
                {jenjang.length > 1 && (
                  <button
                    type="button"
                    className="tombol-mini hapus kpr-hapus"
                    aria-label={'Hapus jenjang ' + (i + 1)}
                    onClick={() => {
                      setJenjang((d) => d.filter((x) => x.id !== j.id));
                      h.tandaiBerubah();
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="tombol kecil" onClick={tambahJenjang}>
              + Tambah jenjang
            </button>
            <label htmlFor="kprFloating">Perkiraan bunga floating (% per tahun)</label>
            <InputPersen id="kprFloating" className="isian-pendek" placeholder="Mis. 10 atau 10,5" value={floating} onNilai={ubah(setFloating)} />
            <small className="bantu">{ketFloating}</small>
          </div>
        )}
        {skema.key === 'syariah' && (
          <div>
            <label htmlFor="kprMargin">Margin per tahun (%)</label>
            <InputPersen id="kprMargin" className="isian-pendek" placeholder="Mis. 7 atau 7,5" value={margin} onNilai={ubah(setMargin)} />
            <small className="bantu">Di brosur biasanya ditulis "margin setara sekian % per tahun". Cicilannya sama sampai lunas.</small>
          </div>
        )}
        {skema.key === 'subsidi' && (
          <div>
            <label htmlFor="kprBungaSubsidi">Bunga per tahun (%)</label>
            <InputPersen id="kprBungaSubsidi" className="isian-pendek" placeholder="Mis. 5" value={bungaSubsidi} onNilai={ubah(setBungaSubsidi)} />
            <small className="bantu">Fixed sampai lunas. Syarat program (batas harga rumah, penghasilan, tenor maksimal) cek ke bank penyalur.</small>
          </div>
        )}
        {skema.key === 'inhouse' && (
          <div>
            <label htmlFor="kprBungaFlat">Bunga flat per tahun (%)</label>
            <InputPersen id="kprBungaFlat" className="isian-pendek" placeholder="Mis. 0 atau 5" value={bungaFlat} onNilai={ubah(setBungaFlat)} />
            <small className="bantu">Isi 0 kalau developer nggak pakai bunga.</small>
          </div>
        )}

        <p className={'pesan ' + h.pesan.jenis} role="alert">
          {h.pesan.teks}
        </p>
        <button type="submit" className="tombol tombol-utama tombol-hitung" disabled={h.sibuk}>
          {h.sibuk ? 'Ngitung…' : 'Hitung'}
        </button>
      </form>

      {h.hasil && (
        <div ref={h.refHasil} className="analisa-hasil">
          <HasilKprView r={h.hasil.data} dp={h.hasil.isian.dp} />
        </div>
      )}
    </div>
  );
}

/** Nama fase buat tabel: Fixed / Fixed 1, Fixed 2 / Floating / Margin / Flat */
function namaFase(fases: FaseKpr[], i: number): string {
  const f = fases[i];
  if (f.type === 'floating') return 'Floating';
  if (f.type === 'margin') return 'Margin';
  if (f.type === 'flat') return 'Flat';
  const fixed = fases.filter((x) => x.type === 'fixed').length;
  const urutan = fases.slice(0, i + 1).filter((x) => x.type === 'fixed').length;
  return fixed > 1 ? 'Fixed ' + urutan : 'Fixed';
}

function HasilKprView({ r, dp }: { r: HasilKpr; dp: number }) {
  const pertama = r.phases[0];
  const terakhir = r.phases[r.phases.length - 1];
  return (
    <>
      <div className="kpi">
        <div className="kpi-item utama">
          <span>Cicilan per bulan</span>
          <b>{rp(pertama.payment)}</b>
          <small>
            {r.phases.length === 1
              ? 'Sama sampai lunas'
              : '→ ' + rp(terakhir.payment) + ' mulai ' + labelBulan(terakhir.startPeriod) + (terakhir.type === 'floating' ? ' (floating)' : '') + ' · ' + r.phases.length + ' fase'}
          </small>
        </div>
        <div className="kpi-item">
          <span>{r.scheme === 'syariah' ? 'Total margin' : 'Total bunga'}</span>
          <b>{rp(r.totalInterest)}</b>
        </div>
        <div className="kpi-item">
          <span>Total semua cicilan</span>
          <b>{rp(r.totalPaid)}</b>
        </div>
      </div>

      <div className="panel">
        <h2 className="analisa-judul">Cicilan per fase</h2>
        <div className="tabel-wadah">
          <table className="tabel kpr-tabel-fase">
            <thead>
              <tr>
                <th>Fase</th>
                <th>Bunga</th>
                <th>Cicilan per bulan</th>
              </tr>
            </thead>
            <tbody>
              {r.phases.map((f, i) => (
                <tr key={i}>
                  <td>
                    <b>{namaFase(r.phases, i)}</b>
                    <small>
                      {labelBulan(f.startPeriod)} – {labelBulan(f.endPeriod)} · {f.toMonth - f.fromMonth + 1} bulan
                    </small>
                  </td>
                  <td>{persen(f.rate)}</td>
                  <td>{rp(f.payment)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2 className="analisa-judul">Ringkasan</h2>
        <dl className="ringkas">
          <dt>Pokok pinjaman (harga − DP)</dt>
          <dd>{rp(r.loanAmount)}</dd>
          {r.scheme === 'konvensional' && !!r.balanceAfterFixed && r.balanceAfterFixed > 0 && (
            <>
              <dt>Sisa pokok pas masa fixed habis</dt>
              <dd>
                {rp(r.balanceAfterFixed)}
                <small>udah kebayar {rp(r.loanAmount - r.balanceAfterFixed)} dari pokok</small>
              </dd>
            </>
          )}
          {r.scheme === 'syariah' && r.sellingPrice !== undefined && (
            <>
              <dt>Harga jual bank (pokok + margin)</dt>
              <dd>{rp(r.sellingPrice)}</dd>
            </>
          )}
          <dt>Total uang keluar (DP + semua cicilan)</dt>
          <dd>{rp(dp + r.totalPaid)}</dd>
          <dt>Lunas</dt>
          <dd>
            {labelBulan(r.firstPeriod)} – {labelBulan(r.lastPeriod)}
            <small>{r.schedule.length} kali cicilan</small>
          </dd>
        </dl>
        <p className="analisa-ket catatan">
          Belum termasuk BPHTB, AJB/notaris, provisi/administrasi, dan asuransi. Bunga floating cuma perkiraan, aslinya ngikut bunga bank saat itu.
        </p>
      </div>

      <div className="panel">
        <h2 className="analisa-judul">Jadwal per bulan</h2>
        <TabelPanjang
          kolom={['Bulan ke', 'Periode', 'Bunga', 'Cicilan', 'Porsi pokok', 'Porsi bunga', 'Sisa pokok']}
          data={r.schedule}
          satuan="bulan"
          baris={(x, i) => (
            <tr key={x.id} className={i > 0 && x.rate !== r.schedule[i - 1].rate ? 'awal-fase' : undefined}>
              <td>{x.id}</td>
              <td>{labelBulan(x.period)}</td>
              <td>{persen(x.rate)}</td>
              <td>{rp(x.payment)}</td>
              <td>{rp(x.principal)}</td>
              <td>{rp(x.interest)}</td>
              <td>{rp(x.balance)}</td>
            </tr>
          )}
        />
      </div>
    </>
  );
}
