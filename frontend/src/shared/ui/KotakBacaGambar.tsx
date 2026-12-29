import { useRef, type ChangeEvent } from 'react';
import { useFileMasuk } from '@/shared/hooks/useFileMasuk';

/**
 * Kotak "baca dari gambar" (struk / screenshot aplikasi): tombol Upload, plus
 * - desktop: seret file ke halaman / tempel gambar (Ctrl+V)
 * - HP (layar sentuh): tombol 📷 Foto (kalau `kamera`)
 * Komponen ini cuma ngurus milih file; bacanya di halaman (onFile).
 */
export interface StatusBaca {
  teks: string;
  jenis?: 'sukses' | 'gagal' | 'awas';
}

interface Props {
  onFile: (file: File) => void;
  sibuk: boolean;
  status: StatusBaca;
  /** Teks mentah hasil baca (buat dicek user) */
  teksKebaca?: string;
  labelUpload: string;
  labelFoto?: string;
  accept?: string;
  /** Tampilin tombol foto pakai kamera di HP */
  kamera?: boolean;
  info?: string;
}

export function KotakBacaGambar({ onFile, sibuk, status, teksKebaca, labelUpload, labelFoto = '📷 Foto', accept = 'image/*', kamera, info }: Props) {
  const inputFoto = useRef<HTMLInputElement>(null);
  const inputUpload = useRef<HTMLInputElement>(null);
  const lagiSeret = useFileMasuk((file) => !sibuk && onFile(file));

  function pilih(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // biar file yang sama bisa dipilih lagi
    if (file) onFile(file);
  }

  return (
    <div className={'kotak-baca' + (lagiSeret ? ' seret' : '')}>
      <div className="kotak-baca-tombol">
        {kamera && (
          <button type="button" className="tombol kotak-baca-foto" disabled={sibuk} onClick={() => inputFoto.current?.click()}>
            {labelFoto}
          </button>
        )}
        <button type="button" className="tombol" disabled={sibuk} onClick={() => inputUpload.current?.click()}>
          {labelUpload}
        </button>
      </div>
      <p className="kotak-baca-info">{info || 'atau seret gambar ke sini / tempel gambar (Ctrl+V)'}</p>
      {kamera && <input ref={inputFoto} type="file" accept="image/*" capture="environment" hidden onChange={pilih} />}
      <input ref={inputUpload} type="file" accept={accept} hidden onChange={pilih} />
      {status.teks && (
        <p className={'kotak-baca-status' + (status.jenis ? ' ' + status.jenis : '')} role="status">
          {status.teks}
        </p>
      )}
      {teksKebaca && (
        <details className="kotak-baca-teks">
          <summary>Lihat teks yang kebaca</summary>
          <pre>{teksKebaca}</pre>
        </details>
      )}
    </div>
  );
}
