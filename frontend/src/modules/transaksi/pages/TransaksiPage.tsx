import { useRef, useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { useMuat } from '@/shared/hooks/useMuat';
import { InputRupiah } from '@/shared/ui/InputRupiah';
import { KotakBacaGambar, type StatusBaca } from '@/shared/ui/KotakBacaGambar';
import { rp } from '@/shared/utils/format';
import { siapkanFile } from '@/shared/utils/file';
import { tanggalPendek } from '@/shared/utils/periode';
import { DaftarTransaksi } from '../components/DaftarTransaksi';
import { transaksiService } from '../transaksi.service';
import type { DataTransaksi, HasilBacaStruk, TipeTransaksi, Transaksi } from '../transaksi.types';
import '../transaksi.css';

type Pesan = { teks: string; jenis?: 'sukses' | 'netral' };

const FORM_KOSONG: DataTransaksi = {
  id: null,
  tanggal: '',
  tipe: 'Pengeluaran',
  kategori: '',
  jumlah: 0,
  keterangan: '',
  akun: '',
  catatan: '',
  bacaId: '',
};

/**
 * Catat transaksi (pengeluaran / pemasukan) + daftar transaksi terakhir.
 * Isian bisa diisi otomatis dari foto / PDF struk (tetap dicek user sebelum Simpan).
 */
export default function TransaksiPage() {
  const info = useMuat(() => transaksiService.infoForm(), []);
  const daftar = useMuat(() => transaksiService.terbaru(), []);
  const [form, setForm] = useState<DataTransaksi>(FORM_KOSONG);
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [sibuk, setSibuk] = useState(false);
  const [lagiBaca, setLagiBaca] = useState(false);
  const [statusStruk, setStatusStruk] = useState<StatusBaca>({ teks: '' });
  const [teksStruk, setTeksStruk] = useState('');
  const refForm = useRef<HTMLFormElement>(null);
  const refJumlah = useRef<HTMLInputElement>(null);

  const hariIni = info.data?.hariIni || '';
  const tanggal = form.tanggal || hariIni; // tanggal kosong = hari ini
  const daftarKategori = info.data?.kategori[form.tipe] || [];
  // Kategori yang dipilih harus ada di daftar tipe ini; kalau nggak, pakai yang pertama
  const kategori = daftarKategori.includes(form.kategori) ? form.kategori : daftarKategori[0] || '';

  function ubah<K extends keyof DataTransaksi>(kunci: K, nilai: DataTransaksi[K]) {
    setForm((f) => ({ ...f, [kunci]: nilai }));
  }

  /** Balik ke "catat baru". Tipe, kategori, tanggal, akun dibiarin biar cepet input berikutnya. */
  function modeBaru() {
    setForm((f) => ({ ...f, id: null, jumlah: 0, keterangan: '', catatan: '', bacaId: '' }));
    setStatusStruk({ teks: '' });
    setTeksStruk('');
  }

  function mulaiUbah(t: Transaksi) {
    setForm({ id: t.id, tanggal: t.tanggal, tipe: t.tipe, kategori: t.kategori, jumlah: t.jumlah, keterangan: t.keterangan, akun: t.akun, catatan: t.catatan, bacaId: '' });
    setStatusStruk({ teks: '' });
    setTeksStruk('');
    const masihAda = (info.data?.kategori[t.tipe] || []).includes(t.kategori);
    setPesan({ teks: masihAda ? '' : 'Kategori lama "' + t.kategori + '" udah nggak ada di daftar, pilih yang baru.' });
    refForm.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!info.data || sibuk) return;
    const data: DataTransaksi = { ...form, tanggal, kategori };
    if (!data.jumlah) return gagal('Isi jumlahnya dulu.', 'trxJumlah');
    if (!data.kategori) return gagal('Pilih kategorinya dulu.', 'trxKategori');
    if (!data.tanggal) return gagal('Isi tanggalnya dulu.', 'trxTanggal');

    setSibuk(true);
    setPesan({ teks: '' });
    try {
      const res = await transaksiService.simpan(data);
      if (!res.ok) {
        setPesan({ teks: res.pesan });
      } else {
        modeBaru();
        setPesan({ teks: res.pesan, jenis: 'sukses' });
        daftar.muatUlang();
      }
    } catch (err) {
      setPesan({ teks: pesanError(err) });
    }
    setSibuk(false);
  }

  function gagal(teks: string, idFokus: string) {
    setPesan({ teks });
    document.getElementById(idFokus)?.focus();
  }

  async function hapus(t: Transaksi) {
    try {
      const res = await transaksiService.hapus(t.id);
      if (!res.ok) return setPesan({ teks: res.pesan });
      if (form.id === t.id) modeBaru();
      setPesan({ teks: res.pesan, jenis: 'sukses' });
      await daftar.muatUlang();
    } catch (err) {
      setPesan({ teks: pesanError(err) });
    }
  }

  async function bacaStruk(file: File) {
    if (lagiBaca || !info.data) return;
    setLagiBaca(true);
    setTeksStruk('');
    setStatusStruk({ teks: 'Membaca struk… (bisa 5–10 detik)' });
    try {
      const res = await transaksiService.bacaStruk(await siapkanFile(file, { bolehPdf: true }));
      if (!res.ok) setStatusStruk({ teks: res.pesan || 'Struk nggak kebaca.', jenis: 'gagal' });
      else isiDariStruk(res);
    } catch (err) {
      setStatusStruk({ teks: pesanError(err), jenis: 'gagal' });
    }
    setLagiBaca(false);
  }

  /** Isi form dari hasil baca (kategori cuma tebakan). Nggak langsung disimpan, user cek dulu. */
  function isiDariStruk(res: HasilBacaStruk) {
    const kebaca: string[] = [];
    const tipe = res.tipe === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran';
    const kategoriTipe = info.data?.kategori[tipe] || [];
    const kategoriKetebak = !!res.kategori && kategoriTipe.includes(res.kategori);
    setForm((f) => ({
      ...f,
      tipe,
      bacaId: res.bacaId || '',
      jumlah: res.jumlah || f.jumlah,
      tanggal: res.tanggal || f.tanggal,
      keterangan: f.keterangan.trim() ? f.keterangan : res.toko || f.keterangan,
      kategori: kategoriKetebak ? res.kategori! : f.kategori,
    }));
    if (tipe === 'Pemasukan') kebaca.push('uang masuk');
    if (res.jumlah) kebaca.push(rp(res.jumlah));
    if (res.tanggal) kebaca.push(tanggalPendek(res.tanggal, hariIni));
    if (res.toko) kebaca.push(res.toko);
    if (kategoriKetebak) kebaca.push(res.kategori!);
    setTeksStruk(res.teks || '');

    if (res.jumlah) {
      const saran = !kategoriKetebak
        ? 'Cek dulu, pilih kategori, terus Simpan.'
        : res.kategoriDari === 'riwayat'
          ? 'Kategori diambil dari transaksi lu sebelumnya di toko ini. Cek dulu, terus Simpan.'
          : res.kategoriDari === 'model'
            ? 'Kategori ditebak dari kebiasaan lu (yakin ' + Math.round((res.kategoriYakin || 0) * 100) + '%). Cek dulu, terus Simpan.'
            : 'Kategori ditebak dari isi struk. Cek dulu, terus Simpan.';
      setStatusStruk({ teks: 'Kebaca: ' + kebaca.join(' · ') + '. ' + saran, jenis: 'sukses' });
    } else {
      setStatusStruk({
        teks: 'Total-nya nggak ketemu' + (kebaca.length ? ' (kebaca: ' + kebaca.join(' · ') + ')' : '') + '. Isi jumlahnya manual ya.',
        jenis: 'gagal',
      });
    }
    refJumlah.current?.focus();
  }

  const error = info.error || daftar.error;

  return (
    <div className="trx-grid">
      <form className="panel" ref={refForm} onSubmit={simpan} noValidate>
        <h1>{form.id ? 'Ubah transaksi' : 'Catat transaksi'}</h1>

        <div className="segmen penuh" role="radiogroup" aria-label="Tipe transaksi">
          {(['Pengeluaran', 'Pemasukan'] as TipeTransaksi[]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={form.tipe === t} className={form.tipe === t ? 'aktif' : ''} onClick={() => ubah('tipe', t)}>
              {t}
            </button>
          ))}
        </div>

        <KotakBacaGambar
          kamera
          labelFoto="📷 Foto struk"
          labelUpload="📎 Upload struk"
          accept="image/*,application/pdf"
          info="atau seret file struk ke sini / tempel gambar (Ctrl+V)"
          onFile={bacaStruk}
          sibuk={lagiBaca || !info.data}
          status={statusStruk}
          teksKebaca={teksStruk}
        />

        <label htmlFor="trxJumlah">Jumlah</label>
        <InputRupiah id="trxJumlah" ref={refJumlah} besar required value={form.jumlah || null} onNilai={(n) => ubah('jumlah', n || 0)} />

        <label htmlFor="trxKategori">Kategori</label>
        <select id="trxKategori" required value={kategori} disabled={!daftarKategori.length} onChange={(e) => ubah('kategori', e.target.value)}>
          {daftarKategori.length ? (
            daftarKategori.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))
          ) : (
            <option value="">{info.data ? 'Belum ada kategori ' + form.tipe.toLowerCase() : 'Memuat…'}</option>
          )}
        </select>

        <label htmlFor="trxTanggal">Tanggal</label>
        <input id="trxTanggal" type="date" required value={tanggal} onChange={(e) => ubah('tanggal', e.target.value)} />

        <label htmlFor="trxKeterangan">Keterangan</label>
        <input id="trxKeterangan" maxLength={200} placeholder="Mis. Nasi padang" value={form.keterangan} onChange={(e) => ubah('keterangan', e.target.value)} />

        <label htmlFor="trxAkun">
          Akun <small>(dibayar pakai apa)</small>
        </label>
        <input id="trxAkun" list="trxAkunList" maxLength={50} placeholder="Mis. Cash, BCA, GoPay" value={form.akun} onChange={(e) => ubah('akun', e.target.value)} />
        <datalist id="trxAkunList">
          {(info.data?.akun || []).map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>

        <label htmlFor="trxCatatan">
          Catatan <small>(opsional)</small>
        </label>
        <input id="trxCatatan" maxLength={500} value={form.catatan} onChange={(e) => ubah('catatan', e.target.value)} />

        <div className="aksi-form">
          {form.id && (
            <button
              type="button"
              className="tombol"
              onClick={() => {
                modeBaru();
                setPesan({ teks: '' });
              }}
            >
              Batal
            </button>
          )}
          <button type="submit" className="tombol tombol-utama" disabled={sibuk || !info.data}>
            {sibuk ? 'Menyimpan…' : form.id ? 'Simpan perubahan' : 'Simpan'}
          </button>
        </div>
        <p className={'pesan' + (pesan.jenis ? ' ' + pesan.jenis : '')} role="status">
          {error || pesan.teks}
        </p>
      </form>

      <DaftarTransaksi daftar={daftar.data} tahunIni={hariIni} editId={form.id} onUbah={mulaiUbah} onHapus={hapus} />
    </div>
  );
}
