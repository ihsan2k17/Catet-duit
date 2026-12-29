import { useRef, useState, type ReactNode } from 'react';
import { pesanError } from '@/shared/api/client';
import type { FileKirim, HasilUpload } from '@/shared/types';
import { keBase64 } from '@/shared/utils/file';
import { Modal } from './Modal';

/**
 * Modal upload banyak transaksi dari Excel (dipakai Reksadana & Saham):
 *   1. Download template  2. Pilih file yang udah diisi  → server simpen yang bener, balikin hasil per baris.
 * Hasilnya bisa di-download (file yang sama bisa dipakai upload ulang buat baris yang gagal).
 */
const MAKS_FILE = 5 * 1024 * 1024;

interface Props<T> {
  judul: string;
  /** Isi langkah 1 (penjelasan kolom template) */
  keterangan: ReactNode;
  /** Ada isinya = data master belum siap → upload dimatiin */
  peringatan: string;
  onTemplate: () => void;
  kirim: (file: FileKirim) => Promise<HasilUpload<T>>;
  onUnduhHasil: (res: HasilUpload<T>) => void;
  /** Ada baris yang kesimpen → halaman muat ulang datanya */
  onBerhasil: (res: HasilUpload<T>) => void;
  onTutup: () => void;
}

export function ModalUploadExcel<T>({ judul, keterangan, peringatan, onTemplate, kirim, onUnduhHasil, onBerhasil, onTutup }: Props<T>) {
  const inputFile = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [namaFile, setNamaFile] = useState('');
  const [pesan, setPesan] = useState({ teks: '', netral: false });
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState<HasilUpload<T> | null>(null);

  function coba(aksi: () => void) {
    try {
      aksi();
    } catch (err) {
      setPesan({ teks: 'File gagal di-download: ' + pesanError(err), netral: false });
    }
  }

  function pilihFile(f: File | undefined) {
    setFile(null);
    setHasil(null);
    setPesan({ teks: '', netral: false });
    if (!f) return;
    setNamaFile(f.name);
    if (!/\.(xlsx|xls)$/i.test(f.name)) return setPesan({ teks: 'File-nya harus Excel (.xlsx). Pakai file template ya.', netral: false });
    if (f.size > MAKS_FILE) return setPesan({ teks: 'File kegedean (maks 5 MB).', netral: false });
    setFile(f);
  }

  async function upload() {
    if (!file || sibuk) return;
    setSibuk(true);
    setPesan({ teks: 'Lagi dibaca & disimpen, bisa beberapa detik…', netral: true });
    try {
      const res = await kirim({ nama: file.name, tipe: file.type, data: await keBase64(file) });
      if (!res.ok) {
        setPesan({ teks: res.pesan, netral: false }); // file yang sama boleh dicoba lagi
      } else {
        setPesan({ teks: '', netral: false });
        setHasil(res);
        setFile(null); // harus pilih file baru dulu kalau mau upload lagi (biar nggak kesimpen dobel)
        if (inputFile.current) inputFile.current.value = '';
        if (res.berhasil) onBerhasil(res);
      }
    } catch (err) {
      setPesan({ teks: pesanError(err), netral: false });
    }
    setSibuk(false);
  }

  const gagal = hasil ? hasil.hasil.filter((h) => h.status === 'Gagal') : [];
  const kelasHasil = hasil ? (!hasil.gagal ? 'siap' : !hasil.berhasil ? 'salah' : 'campur') : '';

  return (
    <Modal judul={judul} onTutup={onTutup}>
      {peringatan && <p className="peringatan">{peringatan}</p>}
      <div className="langkah">
        <h3>1. Download template Excel</h3>
        <div className="langkah-ket">{keterangan}</div>
        <button type="button" className="tombol kecil" onClick={() => coba(onTemplate)}>
          ⬇ Download template (.xlsx)
        </button>
      </div>
      <div className="langkah">
        <h3>2. Upload file yang udah diisi</h3>
        <p className="langkah-ket">Maksimal 500 baris. File-nya cuma disimpen sebentar buat dibaca, abis itu langsung dihapus.</p>
        <div className="pilih-file">
          <button type="button" className="tombol kecil" disabled={sibuk} onClick={() => inputFile.current?.click()}>
            📎 Pilih file Excel
          </button>
          <span>{namaFile}</span>
        </div>
        <input
          ref={inputFile}
          type="file"
          hidden
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          onChange={(e) => pilihFile(e.target.files?.[0])}
        />
      </div>

      {hasil && (
        <div className="hasil-upload" aria-live="polite">
          <p className={'hasil-upload-ringkas ' + kelasHasil}>{hasil.pesan}</p>
          {gagal.length > 0 && (
            <ul className="hasil-upload-salah">
              {gagal.slice(0, 20).map((h) => (
                <li key={h.baris}>
                  Baris {h.baris}: {h.keterangan}
                </li>
              ))}
              {gagal.length > 20 && <li>… dan {gagal.length - 20} baris gagal lagi (lihat file hasil)</li>}
            </ul>
          )}
          <button type="button" className="tombol kecil" onClick={() => coba(() => onUnduhHasil(hasil))}>
            ⬇ Download file hasil (.xlsx)
          </button>
          {gagal.length > 0 && (
            <p className="langkah-ket">File hasil bisa langsung dipakai upload ulang: hapus baris yang "Berhasil", benerin yang "Gagal", terus upload file itu lagi.</p>
          )}
        </div>
      )}

      <p className={'pesan' + (pesan.netral ? ' netral' : '')} role="status">
        {pesan.teks}
      </p>
      <div className="aksi-form">
        <button type="button" className="tombol" onClick={onTutup}>
          {hasil ? 'Tutup' : 'Batal'}
        </button>
        <button type="button" className="tombol tombol-utama" disabled={!file || !!peringatan || sibuk} onClick={upload}>
          {sibuk ? 'Mengupload…' : 'Upload & simpan'}
        </button>
      </div>
    </Modal>
  );
}
