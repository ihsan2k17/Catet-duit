import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { useSesi } from '@/shared/auth/SesiContext';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { KotakBacaGambar, type StatusBaca } from '@/shared/ui/KotakBacaGambar';
import { Modal } from '@/shared/ui/Modal';
import { angka, rp } from '@/shared/utils/format';
import { siapkanFile } from '@/shared/utils/file';
import { tanggalPendek } from '@/shared/utils/periode';
import { sahamService } from '../saham.service';
import type { HasilScreenshotSaham, JenisTransaksi, KodeSaham } from '../saham.types';
import { cekMaster, LEMBAR_PER_LOT, rapihinKode } from '../utils/master';

function hariIni(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

interface Props {
  jenisAwal: JenisTransaksi[] | null;
  sahamAwal: KodeSaham[] | null;
  galat: string[];
  /** RDN yang pernah dipakai (buat saran), yang pertama jadi isian awal */
  daftarRdn: string[];
  onTersimpan: (pesan: string) => void;
  onTutup: () => void;
}

/**
 * Tambah 1 transaksi saham. Bisa diisi otomatis dari screenshot detail order aplikasi sekuritas
 * (tetap dicek dulu sebelum Simpan).
 */
export function ModalTransaksiSaham({ jenisAwal, sahamAwal, galat: galatAwal, daftarRdn, onTersimpan, onTutup }: Props) {
  const { user } = useSesi();
  // Master bisa disegerin dari hasil baca screenshot (kalau yang di halaman ketinggalan / kosong)
  const [daftarJenis, setDaftarJenis] = useState(jenisAwal);
  const [daftarSaham, setDaftarSaham] = useState(sahamAwal);
  const [galat, setGalat] = useState(galatAwal);
  const [tanggal, setTanggal] = useState(hariIni);
  const [jenis, setJenis] = useState('');
  const [rdn, setRdn] = useState(daftarRdn[0] || '');
  const [kode, setKode] = useState('');
  const [lot, setLot] = useState<number | null>(null);
  const [harga, setHarga] = useState<number | null>(null);
  const [ppn, setPpn] = useState<number | null>(null);
  const [bacaId, setBacaId] = useState('');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [lagiBaca, setLagiBaca] = useState(false);
  const [status, setStatus] = useState<StatusBaca>({ teks: '' });
  const [teksSs, setTeksSs] = useState('');

  const saham = daftarSaham || [];
  const pilihanJenis = [...new Set((daftarJenis || []).map((j) => j.jenis))];
  const peringatan = cekMaster(daftarJenis, daftarSaham, galat);
  const dataKode = saham.find((s) => s.jenisSaham === kode.trim());
  const total = (lot || 0) * LEMBAR_PER_LOT * (harga || 0);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    const kodeRapi = rapihinKode(kode, saham);
    setKode(kodeRapi);
    const salah = (teks: string, id: string) => {
      setPesan(teks);
      document.getElementById(id)?.focus();
    };
    if (!tanggal) return salah('Isi tanggalnya dulu.', 'stTanggal');
    if (!jenis) return salah('Pilih jenisnya dulu.', 'stJenis');
    if (!rdn.trim()) return salah('Isi rekening dana nasabah (RDN) dulu.', 'stRdn');
    if (!kodeRapi) return salah('Isi kode sahamnya dulu.', 'stKode');
    if (!saham.some((s) => s.jenisSaham === kodeRapi)) return salah('Kode "' + kodeRapi + '" nggak ada di Master Jenis Saham.', 'stKode');
    if (!lot) return salah('Isi satuan lot dulu (minimal 1).', 'stLot');
    if (!harga) return salah('Isi harga per lembar dulu.', 'stHarga');

    setSibuk(true);
    setPesan('');
    try {
      const res = await sahamService.simpan({ tanggal, jenis, rekeningDanaNasabah: rdn.trim(), jenisSaham: kodeRapi, satuanLot: lot, hargaPerLembar: harga, ppn: ppn || 0, bacaId });
      if (res && res.ok === false) {
        setPesan(res.pesan);
        setSibuk(false);
        return;
      }
      onTersimpan(res?.pesan || 'Transaksi saham tersimpan.');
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
      const res = await sahamService.bacaScreenshot(await siapkanFile(file, { sisiMaks: 2000, kualitas: 0.9 }));
      if (!res.ok) setStatus({ teks: res.pesan || 'Screenshot nggak kebaca.', jenis: 'gagal' });
      else isiDariScreenshot(res);
    } catch (err) {
      setStatus({ teks: pesanError(err), jenis: 'gagal' });
    }
    setLagiBaca(false);
  }

  /** Isi form dari hasil baca. Nggak langsung disimpen: user cek dulu. */
  function isiDariScreenshot(res: HasilScreenshotSaham) {
    setBacaId(res.bacaId || '');
    const jenisM = res.daftarJenis?.length ? res.daftarJenis : daftarJenis || [];
    const sahamM = res.daftarSaham?.length ? res.daftarSaham : saham;
    if (res.daftarJenis?.length) setDaftarJenis(res.daftarJenis);
    if (res.daftarSaham?.length) setDaftarSaham(res.daftarSaham);
    if (res.daftarJenis?.length && res.daftarSaham?.length) setGalat([]);

    const kebaca: string[] = [];
    const kodeBaru = res.kode ? rapihinKode(res.kode, sahamM) : kode;
    if (res.kode) {
      setKode(kodeBaru);
      kebaca.push(kodeBaru);
    }
    const jenisAda = !!res.jenis && jenisM.some((j) => j.jenis === res.jenis);
    if (jenisAda) {
      setJenis(res.jenis!);
      kebaca.push(res.jenis!);
    }
    if (res.tanggal) {
      setTanggal(res.tanggal);
      kebaca.push(tanggalPendek(res.tanggal, String(new Date().getFullYear())));
    }
    if (res.lot) setLot(res.lot);
    if (res.harga) setHarga(res.harga);
    if (res.lot && res.harga) kebaca.push(angka(res.lot) + ' lot × ' + rp(res.harga));
    else if (res.lot) kebaca.push(angka(res.lot) + ' lot');
    else if (res.harga) kebaca.push('harga ' + rp(res.harga));
    if (res.fee) {
      setPpn(res.fee);
      kebaca.push('biaya ' + rp(res.fee));
    }
    setTeksSs(res.teks || '');

    if (!kebaca.length) {
      setStatus({ teks: 'Data order nggak ketemu di gambar ini. Pakai screenshot halaman detail order ya.', jenis: 'gagal' });
      return;
    }
    const jenisAkhir = jenisAda ? res.jenis : jenis;
    const kurang: string[] = [];
    if (!res.kode) kurang.push('kode saham');
    if (!jenisAkhir) kurang.push('jenis');
    if (!res.tanggal) kurang.push('tanggal');
    if (!res.lot) kurang.push('lot');
    if (!res.harga) kurang.push('harga');
    const kalimat = ['Kebaca: ' + kebaca.join(' · ') + '.'];
    if (res.cocok) kalimat.push('Total cocok sama nominal di screenshot ✓.');
    (res.catatan || []).forEach((c) => kalimat.push(c));
    if (res.kode && !res.kodeDiMaster) kalimat.push('Kode ' + res.kode + ' belum ada di Master Jenis Saham.');
    if (kurang.length) kalimat.push('Isi manual: ' + kurang.join(', ') + '.');
    kalimat.push('Cek dulu, terus Simpan.');
    setStatus({ teks: kalimat.join(' '), jenis: !kurang.length && !(res.catatan || []).length && res.kodeDiMaster ? 'sukses' : 'awas' });

    // Fokus ke isian pertama yang masih kosong; kalau lengkap ke RDN (nggak ada di screenshot)
    const kosong = [
      ['stJenis', jenisAkhir],
      ['stKode', kodeBaru],
      ['stLot', res.lot || lot],
      ['stHarga', res.harga || harga],
      ['stRdn', rdn.trim()],
    ].find(([, v]) => !v);
    if (kosong) requestAnimationFrame(() => document.getElementById(kosong[0] as string)?.focus());
  }

  return (
    <Modal judul="Tambah transaksi saham" onTutup={onTutup}>
      <form onSubmit={simpan} noValidate>
        {peringatan && <p className="peringatan">{peringatan}</p>}
        <KotakBacaGambar labelUpload="Upload Screenshot" onFile={bacaScreenshot} sibuk={lagiBaca} status={status} teksKebaca={teksSs} />

        <div className="form-grid">
          <div>
            <label htmlFor="stTanggal">Tanggal</label>
            <input id="stTanggal" type="date" required value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </div>
          <div>
            <label htmlFor="stTahun">
              Tahun <small>(otomatis)</small>
            </label>
            <input id="stTahun" readOnly tabIndex={-1} value={tanggal.slice(0, 4)} />
          </div>
        </div>

        <label htmlFor="stJenis">Jenis</label>
        <select id="stJenis" required data-fokus value={jenis} onChange={(e) => setJenis(e.target.value)}>
          <option value="">{daftarJenis ? 'Pilih jenis…' : 'Memuat jenis…'}</option>
          {pilihanJenis.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>

        <label htmlFor="stRdn">
          Rekening dana nasabah <small>(RDN)</small>
        </label>
        <input id="stRdn" list="stRdnList" maxLength={100} placeholder="Mis. 10000" autoComplete="off" value={rdn} onChange={(e) => setRdn(e.target.value)} />
        <datalist id="stRdnList">
          {daftarRdn.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>

        <label htmlFor="stKode">
          Jenis saham <small>(kode)</small>
        </label>
        <input
          id="stKode"
          list="stKodeList"
          maxLength={20}
          placeholder="Mis. BBCA"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={kode}
          onChange={(e) => setKode(e.target.value.trim() ? rapihinKode(e.target.value, saham) : '')}
        />
        <datalist id="stKodeList">
          {saham.map((s) => (
            <option key={s.jenisSaham} value={s.jenisSaham}>
              {s.keterangan}
            </option>
          ))}
        </datalist>
        <p className={'bantu' + (kode.trim() && !dataKode ? ' salah' : '')} aria-live="polite">
          {!kode.trim() ? '' : dataKode ? dataKode.keterangan || 'Ada di Master Jenis Saham ✓' : 'Kode "' + kode.trim() + '" nggak ada di Master Jenis Saham.'}
        </p>

        <div className="form-grid">
          <div>
            <label htmlFor="stLot">Satuan lot</label>
            <input
              id="stLot"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={lot === null ? '' : angka(lot)}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, '');
                setLot(d ? Number(d) : null);
              }}
            />
          </div>
          <div>
            <label htmlFor="stHarga">Harga per lembar</label>
            <InputRupiah id="stHarga" value={harga} onNilai={setHarga} />
          </div>
        </div>

        <div className="st-total" aria-live="polite">
          <div>
            Total harga dalam lot
            <small>{lot && harga ? angka(lot) + ' lot × ' + LEMBAR_PER_LOT + ' lembar × ' + rp(harga) : 'lot × ' + LEMBAR_PER_LOT + ' lembar × harga per lembar'}</small>
          </div>
          <b>{rp(total)}</b>
        </div>

        <label htmlFor="stPpn">
          PPN <small>(opsional)</small>
        </label>
        <InputRupiah id="stPpn" value={ppn} onNilai={setPpn} />

        <p className="st-oleh">
          Dicatat atas nama <b>{user.email}</b>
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
