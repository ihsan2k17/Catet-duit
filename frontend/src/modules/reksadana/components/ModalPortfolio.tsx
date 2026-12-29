import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { Modal } from '@/shared/ui/Modal';
import { reksadanaService } from '../reksadana.service';
import type { HasilPortfolio, Portfolio } from '../reksadana.types';

/** Tambah portfolio baru (diubah = null) atau ubah nama / keterangan portfolio. */
interface Props {
  diubah: Portfolio | null;
  onSelesai: (res: HasilPortfolio) => void;
  onTutup: () => void;
}

export function ModalPortfolio({ diubah, onSelesai, onTutup }: Props) {
  const [nama, setNama] = useState(diubah?.portfolio || '');
  const [ket, setKet] = useState(diubah?.keterangan || '');
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!nama.trim()) {
      setPesan('Isi nama portfolio dulu.');
      document.getElementById('rdNamaPortfolio')?.focus();
      return;
    }
    setSibuk(true);
    try {
      const res = await reksadanaService.simpanPortfolio({
        ...(diubah ? { portfolioId: diubah.portfolioId } : {}),
        portfolio: nama.trim(),
        keterangan: ket.trim(),
      });
      if (!res.ok) {
        setPesan(res.pesan);
        setSibuk(false);
        return;
      }
      onSelesai(res);
    } catch (err) {
      setPesan(pesanError(err));
      setSibuk(false);
    }
  }

  return (
    <Modal judul={diubah ? 'Ubah portfolio' : 'Tambah portfolio'} onTutup={onTutup}>
      <form onSubmit={simpan} noValidate>
        <label htmlFor="rdNamaPortfolio">Nama portfolio</label>
        <input id="rdNamaPortfolio" maxLength={60} placeholder="Mis. Dana Darurat" autoComplete="off" data-fokus value={nama} onChange={(e) => setNama(e.target.value)} />
        <label htmlFor="rdKetPortfolio">
          Keterangan <small>(opsional)</small>
        </label>
        <input id="rdKetPortfolio" maxLength={200} placeholder="Mis. Buat jaga-jaga 6 bulan" autoComplete="off" value={ket} onChange={(e) => setKet(e.target.value)} />
        <p className="pesan" role="status">
          {pesan}
        </p>
        <div className="aksi-form">
          <button type="button" className="tombol" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" className="tombol tombol-utama" disabled={sibuk}>
            {sibuk ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
