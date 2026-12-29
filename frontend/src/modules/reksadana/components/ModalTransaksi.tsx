import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { useSesi } from '@/shared/auth/SesiContext';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { KotakBacaGambar, type StatusBaca } from '@/shared/ui/KotakBacaGambar';
import { Modal } from '@/shared/ui/Modal';
import { angkaIndonesia, desimal, rp } from '@/shared/utils/format';
import { siapkanFile } from '@/shared/utils/file';
import { tanggalPendek } from '@/shared/utils/periode';
import { reksadanaService } from '../reksadana.service';
import type { HasilScreenshot, MasterReksadana, Portfolio, RingkasanProduk } from '../reksadana.types';
import { arahJenis, cekMaster } from '../utils/master';

/** Tanggal hari ini di HP/laptop user, format 'yyyy-mm-dd' */
function hariIni(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

interface Props {
  portfolio: Portfolio;
  masterAwal: MasterReksadana | null;
  ringkasan: RingkasanProduk[];
  onTersimpan: (pesan: string) => void;
  onTutup: () => void;
}

/**
 * Tambah 1 transaksi reksadana ke portfolio yang lagi dibuka.
 * Bisa diisi otomatis dari screenshot detail pembelian / penjualan aplikasi reksadana (tetap dicek dulu sebelum Simpan).
 */
export function ModalTransaksi({ portfolio, masterAwal, ringkasan, onTersimpan, onTutup }: Props) {
  const { user } = useSesi();
  const [master, setMaster] = useState(masterAwal); // bisa ke-update dari hasil baca screenshot
  const [tanggal, setTanggal] = useState(hariIni);
  const [jenisTrx, setJenisTrx] = useState('');
  const [jenisRd, setJenisRd] = useState('');
  const [produk, setProduk] = useState('');
  const [uang, setUang] = useState<number | null>(null);
  const [nav, setNav] = useState('');
  const [unitTeks, setUnitTeks] = useState('');
  const [bacaId, setBacaId] = useState('');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [lagiBaca, setLagiBaca] = useState(false);
  const [status, setStatus] = useState<StatusBaca>({ teks: '' });
  const [teksSs, setTeksSs] = useState('');

  const masterSekarang = master || masterAwal;
  const peringatan = cekMaster(masterSekarang);
  const produkTersaring = (masterSekarang?.produk || []).filter((p) => !jenisRd || p.jenisReksadana === jenisRd);
  const produkDipilih = produkTersaring.some((p) => p.produkReksadana === produk) ? produk : '';
  const punya = ringkasan.find((r) => r.produkReksadana === produkDipilih) || null;

  // Jumlah unit: diisi manual, atau otomatis uang ÷ NAV
  const navAngka = angkaIndonesia(nav);
  const unitIsi = angkaIndonesia(unitTeks);
  let jumlahUnit = 0;
  let rumus = 'jumlah uang ÷ NAV';
  if (unitIsi > 0) {
    jumlahUnit = unitIsi;
    rumus = 'diisi manual';
  } else if ((uang || 0) > 0 && navAngka > 0) {
    jumlahUnit = Math.round(((uang || 0) / navAngka) * 10000) / 10000;
    rumus = rp(uang || 0) + ' ÷ ' + desimal(navAngka);
  }

  // Penjualan: perkiraan keuntungan dari modal rata-rata (hitungan pastinya di server) + cek unit cukup
  const keluar = arahJenis(masterSekarang, jenisTrx) === 'Keluar';
  const tampilUntung = keluar && !!punya && punya.unit > 0 && jumlahUnit > 0 && (uang || 0) > 0;
  const untung = tampilUntung ? Math.round((uang || 0) - Math.min(jumlahUnit, punya!.unit) * (punya!.modal / punya!.unit)) : 0;
  const unitKurang = keluar && !!produkDipilih && jumlahUnit > 0 && jumlahUnit > (punya?.unit || 0) + 0.00005;

  let infoProduk = '';
  if (unitKurang) infoProduk = 'Unit nggak cukup: cuma punya ' + desimal(punya?.unit || 0) + ' unit, mau dijual ' + desimal(jumlahUnit) + ' unit.';
  else if (produkDipilih && punya && punya.unit > 0) infoProduk = 'Punya ' + desimal(punya.unit) + ' unit di portfolio ini · modal rata-rata ' + rp(punya.modal / punya.unit) + '/unit';
  else if (produkDipilih) infoProduk = 'Belum punya unit produk ini di portfolio ini.';

  function pilihProduk(nama: string) {
    setProduk(nama);
    // Pilih produk waktu jenis masih "Semua jenis" → jenisnya ikut keisi
    const p = masterSekarang?.produk.find((x) => x.produkReksadana === nama);
    if (p && !jenisRd) setJenisRd(p.jenisReksadana);
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    const salah = (teks: string, id: string) => {
      setPesan(teks);
      document.getElementById(id)?.focus();
    };
    if (!tanggal) return salah('Isi tanggalnya dulu.', 'rdTanggal');
    if (!jenisTrx) return salah('Pilih jenis transaksinya dulu.', 'rdJenisTrx');
    if (!produkDipilih) return salah('Pilih produk reksadananya dulu.', 'rdProduk');
    if (!uang) return salah('Isi jumlah uang dulu.', 'rdUang');
    if (!(navAngka > 0)) return salah('Isi NAV dulu (pakai koma buat desimal, mis. 1.234,5678).', 'rdNav');
    if (Number.isNaN(unitIsi)) return salah('Jumlah unit nggak kebaca. Pakai koma buat desimal, mis. 123,4567.', 'rdUnit');

    setSibuk(true);
    setPesan('');
    try {
      const res = await reksadanaService.simpan({
        portfolioId: portfolio.portfolioId,
        tanggal,
        jenisTransaksi: jenisTrx,
        jenisReksadana: jenisRd,
        produkReksadana: produkDipilih,
        jumlahUang: uang,
        nav: navAngka,
        jumlahUnit: unitIsi,
        bacaId, // dari screenshot → dicatat ke Log Baca Reksadana
      });
      onTersimpan(res.pesan);
    } catch (err) {
      setPesan(pesanError(err));
      setSibuk(false);
    }
  }

  async function bacaScreenshot(file: File) {
    if (lagiBaca) return;
    if (!/^image\//i.test(file.type)) return setStatus({ teks: 'Pakai gambar screenshot (JPG/PNG) ya.', jenis: 'gagal' });
    setLagiBaca(true);
    setTeksSs('');
    setStatus({ teks: 'Membaca screenshot…' });
    try {
      const kirim = await siapkanFile(file, { sisiMaks: 2000, kualitas: 0.9 }); // sisi 2000px biar tulisannya tetap kebaca
      const res = await reksadanaService.bacaScreenshot(portfolio.portfolioId, kirim);
      if (!res.ok) setStatus({ teks: res.pesan || 'Screenshot nggak kebaca.', jenis: 'gagal' });
      else isiDariScreenshot(res);
    } catch (err) {
      setStatus({ teks: pesanError(err), jenis: 'gagal' });
    }
    setLagiBaca(false);
  }

  /** Isi form dari hasil baca. Nggak langsung disimpen: user cek dulu. */
  function isiDariScreenshot(res: HasilScreenshot) {
    const m = res.master || masterSekarang;
    if (res.master) setMaster(res.master);
    setBacaId(res.bacaId || '');
    const kebaca: string[] = [];
    const jenisAda = !!res.jenisTransaksi && !!m?.jenisTransaksi.some((j) => j.jenis === res.jenisTransaksi);
    const jenisBaru = jenisAda ? res.jenisTransaksi! : jenisTrx;
    if (jenisAda) {
      setJenisTrx(res.jenisTransaksi!);
      kebaca.push(res.jenisTransaksi!);
    }
    let produkBaru = produkDipilih;
    if (res.produkReksadana) {
      setProduk(res.produkReksadana);
      setJenisRd(res.jenisReksadana || m?.produk.find((p) => p.produkReksadana === res.produkReksadana)?.jenisReksadana || '');
      produkBaru = res.produkReksadana;
      kebaca.push(res.produkReksadana);
    } else if (res.produkTeks || res.jenisReksadana) {
      // Screenshot nyebut produk yang belum ada di master → pilihan produk lama dikosongin biar nggak salah simpan
      setJenisRd(res.jenisReksadana || '');
      if (res.produkTeks) {
        setProduk('');
        produkBaru = '';
      }
    }
    if (res.tanggal) {
      setTanggal(res.tanggal);
      kebaca.push(tanggalPendek(res.tanggal, String(new Date().getFullYear())));
    }
    if (res.jumlahUang) {
      setUang(res.jumlahUang);
      kebaca.push(rp(res.jumlahUang));
    }
    if (res.nav) setNav(desimal(res.nav));
    if (res.jumlahUnit) setUnitTeks(desimal(res.jumlahUnit));
    if (res.jumlahUnit && res.nav) kebaca.push(desimal(res.jumlahUnit) + ' unit × NAV ' + desimal(res.nav));
    setTeksSs(res.teks || '');

    if (!kebaca.length) {
      setStatus({ teks: 'Data transaksi nggak ketemu di gambar ini. Pakai screenshot halaman detail pembelian / penjualan ya.', jenis: 'gagal' });
      return;
    }
    const kurang: string[] = [];
    if (!jenisBaru) kurang.push('jenis transaksi');
    if (!produkBaru) kurang.push('produk');
    if (!res.jumlahUang) kurang.push('jumlah uang');
    if (!res.nav) kurang.push('NAV');
    const kalimat = ['Kebaca: ' + kebaca.join(' · ') + '.'];
    if (res.cocok) kalimat.push('Unit × NAV cocok sama jumlah uang ✓.');
    if (res.navDihitung) kalimat.push('NAV nggak ada di screenshot, jadi dihitung dari jumlah ÷ unit.');
    if (res.keuntunganAplikasi !== null && res.keuntunganAplikasi !== undefined) {
      kalimat.push(
        'Keuntungan di aplikasi: ' + (res.keuntunganAplikasi >= 0 ? '+' : '−') + rp(Math.abs(res.keuntunganAplikasi)) + ' (Catet Duit ngitung sendiri pakai modal rata-rata, hasilnya bisa beda).',
      );
    }
    (res.catatan || []).forEach((c) => kalimat.push(c));
    if (kurang.length) kalimat.push('Isi manual: ' + kurang.join(', ') + '.');
    kalimat.push('Cek dulu, terus Simpan.');
    setStatus({ teks: kalimat.join(' '), jenis: !kurang.length && !(res.catatan || []).length ? 'sukses' : 'awas' });

    // Fokus ke isian pertama yang masih kosong
    const kosong = [
      ['rdJenisTrx', jenisBaru],
      ['rdProduk', produkBaru],
      ['rdUang', res.jumlahUang],
      ['rdNav', res.nav],
    ].find(([, v]) => !v);
    if (kosong) requestAnimationFrame(() => document.getElementById(kosong[0] as string)?.focus());
  }

  return (
    <Modal judul="Tambah transaksi reksadana" onTutup={onTutup}>
      <form onSubmit={simpan} noValidate>
        {peringatan && <p className="peringatan">{peringatan}</p>}
        <KotakBacaGambar labelUpload="Upload Screenshot" onFile={bacaScreenshot} sibuk={lagiBaca} status={status} teksKebaca={teksSs} />

        <div className="form-grid">
          <div>
            <label htmlFor="rdTanggal">Tanggal</label>
            <input id="rdTanggal" type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rdTahun">
              Tahun <small>(otomatis)</small>
            </label>
            <input id="rdTahun" readOnly tabIndex={-1} value={tanggal.slice(0, 4)} />
          </div>
        </div>

        <label htmlFor="rdJenisTrx">Jenis transaksi</label>
        <select id="rdJenisTrx" required data-fokus value={jenisTrx} onChange={(e) => setJenisTrx(e.target.value)}>
          <option value="">{masterSekarang ? 'Pilih jenis…' : 'Memuat…'}</option>
          {(masterSekarang?.jenisTransaksi || []).map((j) => (
            <option key={j.jenis} value={j.jenis}>
              {j.jenis}
            </option>
          ))}
        </select>

        <label htmlFor="rdJenisRd">Jenis reksadana</label>
        <select id="rdJenisRd" value={jenisRd} onChange={(e) => setJenisRd(e.target.value)}>
          <option value="">Semua jenis</option>
          {(masterSekarang?.jenisReksadana || []).map((j) => (
            <option key={j.jenisReksadana} value={j.jenisReksadana}>
              {j.jenisReksadana}
            </option>
          ))}
        </select>

        <label htmlFor="rdProduk">Produk reksadana</label>
        <select id="rdProduk" required value={produkDipilih} onChange={(e) => pilihProduk(e.target.value)}>
          <option value="">Pilih produk…</option>
          {produkTersaring.map((p) => (
            <option key={p.produkReksadana} value={p.produkReksadana}>
              {p.produkReksadana}
            </option>
          ))}
        </select>
        <p className={'bantu' + (unitKurang ? ' salah' : '')} aria-live="polite">
          {infoProduk}
        </p>

        <div className="form-grid">
          <div>
            <label htmlFor="rdUang">Jumlah uang</label>
            <InputRupiah id="rdUang" value={uang} onNilai={setUang} />
          </div>
          <div>
            <label htmlFor="rdNav">
              NAV <small>(per unit)</small>
            </label>
            <div className="input-rp">
              <span aria-hidden="true">Rp</span>
              <input id="rdNav" inputMode="decimal" autoComplete="off" placeholder="0,0000" value={nav} onChange={(e) => setNav(e.target.value.replace(/[^\d.,]/g, ''))} />
            </div>
          </div>
        </div>

        <label htmlFor="rdUnit">
          Jumlah unit <small>(kosongin = otomatis jumlah uang ÷ NAV)</small>
        </label>
        <input id="rdUnit" inputMode="decimal" autoComplete="off" placeholder="otomatis" value={unitTeks} onChange={(e) => setUnitTeks(e.target.value.replace(/[^\d.,]/g, ''))} />

        <div className="rd-hitung" aria-live="polite">
          <div className="rd-hitung-baris">
            <div>
              Jumlah unit <small>{rumus}</small>
            </div>
            <b>{desimal(jumlahUnit)} unit</b>
          </div>
          {tampilUntung && (
            <div className="rd-hitung-baris">
              <div>
                Perkiraan keuntungan <small>uang jual − unit × modal rata-rata</small>
              </div>
              <b className={untung >= 0 ? 'plus' : 'minus'}>{(untung >= 0 ? '+' : '−') + rp(Math.abs(untung))}</b>
            </div>
          )}
        </div>

        <p className="rd-oleh">
          Masuk ke portfolio <b>{portfolio.portfolio}</b>, dicatat atas nama <b>{user.email}</b>
        </p>
        <p className="pesan" role="status">
          {pesan}
        </p>
        <div className="aksi-form">
          <button type="button" className="tombol" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" className="tombol tombol-utama" disabled={sibuk || !!peringatan}>
            {sibuk ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
