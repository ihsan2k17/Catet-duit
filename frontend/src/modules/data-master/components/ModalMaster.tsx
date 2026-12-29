import { useState, type FormEvent } from 'react';
import { pesanError } from '@/shared/api/client';
import { Modal } from '@/shared/ui/Modal';
import { dataMasterService } from '../datamaster.service';
import { TAB } from '../datamaster.tab';
import type { IsiMaster, KunciMaster } from '../datamaster.types';

/** Tambah (diubah = null) / ubah 1 isi master. */
interface Props {
  tab: KunciMaster;
  diubah: IsiMaster | null;
  jenisReksadana: IsiMaster[];
  onTersimpan: (pesan: string) => void;
  onTutup: () => void;
}

export function ModalMaster({ tab, diubah, jenisReksadana, onTersimpan, onTutup }: Props) {
  const t = TAB[tab];
  const [nama, setNama] = useState(diubah?.nama || '');
  const [ket, setKet] = useState(diubah?.keterangan || '');
  const [jenisRd, setJenisRd] = useState(diubah?.jenisReksadana || '');
  const [arah, setArah] = useState(diubah?.arah || '');
  const [pesan, setPesan] = useState(tab === 'produkReksadana' && !jenisReksadana.length ? 'Jenis reksadana masih kosong. Tambahin dulu di tab Jenis Reksadana.' : '');
  const [sibuk, setSibuk] = useState(false);
  const arahTerkunci = !!diubah?.dipakaiReksadana;

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (!nama.trim()) {
      setPesan('Isi ' + t.labelNama.toLowerCase() + ' dulu.');
      document.getElementById('dmNama')?.focus();
      return;
    }
    if (tab === 'produkReksadana' && !jenisRd) {
      setPesan('Pilih jenis reksadananya dulu.');
      document.getElementById('dmJenisRd')?.focus();
      return;
    }
    setSibuk(true);
    try {
      const res = await dataMasterService.simpan(tab, {
        namaLama: diubah ? diubah.nama : '',
        nama: nama.trim(),
        keterangan: ket.trim(),
        ...(tab === 'produkReksadana' ? { jenisReksadana: jenisRd } : {}),
        ...(tab === 'jenisTransaksi' ? { arah } : {}),
      });
      if (!res.ok) {
        setPesan(res.pesan);
        setSibuk(false);
        return;
      }
      onTersimpan(res.pesan);
    } catch (err) {
      setPesan(pesanError(err));
      setSibuk(false);
    }
  }

  return (
    <Modal judul={(diubah ? 'Ubah ' : 'Tambah ') + t.labelNama.toLowerCase()} onTutup={onTutup}>
      <form onSubmit={simpan} noValidate>
        <label htmlFor="dmNama">{t.labelNama}</label>
        <input
          id="dmNama"
          data-fokus
          autoComplete="off"
          placeholder={t.contoh}
          maxLength={t.maks}
          autoCapitalize={t.hurufBesar ? 'characters' : 'sentences'}
          value={nama}
          onChange={(e) => setNama(t.hurufBesar ? e.target.value.toUpperCase() : e.target.value)}
        />
        {!!diubah?.dipakai && <p className="bantu">Kalau namanya diganti, {diubah.dipakai} data yang pakai nama ini ikut diganti.</p>}

        {tab === 'produkReksadana' && (
          <>
            <label htmlFor="dmJenisRd">Jenis reksadana</label>
            <select id="dmJenisRd" value={jenisRd} onChange={(e) => setJenisRd(e.target.value)}>
              <option value="">Pilih jenis…</option>
              {jenisReksadana.map((j) => (
                <option key={j.nama} value={j.nama}>
                  {j.nama}
                </option>
              ))}
            </select>
          </>
        )}

        {tab === 'jenisTransaksi' && (
          <>
            <label htmlFor="dmArah">Arah</label>
            <select id="dmArah" value={arah} disabled={arahTerkunci} onChange={(e) => setArah(e.target.value)}>
              <option value="">Tanpa arah (mis. Dividen)</option>
              <option value="Masuk">Masuk: bertambah (mis. Pembelian)</option>
              <option value="Keluar">Keluar: berkurang (mis. Penjualan)</option>
            </select>
            <p className={'bantu' + (arahTerkunci ? ' salah' : '')}>
              {arahTerkunci
                ? 'Arah nggak bisa diganti: udah dipakai ' + diubah!.dipakaiReksadana + ' transaksi reksadana.'
                : 'Di halaman Reksadana cuma jenis yang arahnya Masuk / Keluar yang bisa dipilih.'}
            </p>
          </>
        )}

        <label htmlFor="dmKet">
          Keterangan <small>(opsional)</small>
        </label>
        <input id="dmKet" maxLength={200} autoComplete="off" value={ket} onChange={(e) => setKet(e.target.value)} />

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
