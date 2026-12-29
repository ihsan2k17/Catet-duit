import { useState } from 'react';
import { pesanError } from '@/shared/api/client';
import { useMuat } from '@/shared/hooks/useMuat';
import { TombolHapus } from '@/shared/ui/TombolHapus';
import { ModalMaster } from '../components/ModalMaster';
import { dataMasterService } from '../datamaster.service';
import { TAB, URUTAN_TAB } from '../datamaster.tab';
import type { IsiMaster, KunciMaster } from '../datamaster.types';
import '../datamaster.css';

type Pesan = { teks: string; sukses?: boolean };

/**
 * Data Master: daftar pilihan yang dipakai di halaman Saham & Reksadana (dipakai bareng semua user).
 * Semua tab dimuat sekali; ganti tab nggak manggil server lagi. Cuma admin yang bisa tambah / ubah / hapus.
 */
export default function DataMasterPage() {
  const data = useMuat(() => dataMasterService.semua(), []);
  const [tab, setTab] = useState<KunciMaster>('kodeSaham');
  const [cari, setCari] = useState('');
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [modal, setModal] = useState<{ diubah: IsiMaster | null } | null>(null);

  const d = data.data;
  const t = TAB[tab];
  const semua = d?.[tab] || [];
  const kunci = cari.trim().toLowerCase();
  const tampil = semua.filter((x) => !kunci || (x.nama + ' ' + x.keterangan + ' ' + (x.jenisReksadana || '') + ' ' + (x.arah || '')).toLowerCase().includes(kunci));
  const galat = d?.galat?.[tab];

  function gantiTab(baru: KunciMaster) {
    setTab(baru);
    setCari('');
    setPesan({ teks: '' });
  }

  async function hapus(x: IsiMaster) {
    try {
      const res = await dataMasterService.hapus(tab, x.nama);
      setPesan({ teks: res.pesan, sukses: res.ok });
    } catch (err) {
      setPesan({ teks: pesanError(err) });
    }
    await data.muatUlang();
  }

  return (
    <div className="dm">
      <div className="kepala-halaman">
        <div>
          <h1>Data Master</h1>
          <p className="sub">Daftar pilihan yang dipakai di halaman Saham &amp; Reksadana. Dipakai bareng semua user.</p>
        </div>
      </div>
      <p className={'pesan' + (pesan.sukses ? ' sukses' : '')} role="status">
        {data.error || pesan.teks}
      </p>

      <div className="tab-bar" role="tablist" aria-label="Jenis data master">
        {URUTAN_TAB.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={k === tab} className={k === tab ? 'aktif' : ''} onClick={() => gantiTab(k)}>
            {TAB[k].judul} {d && <small>{d[k]?.length ?? ''}</small>}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="dm-atas">
          <div>
            <h2>{t.judul}</h2>
            <p className="sub">{!d ? 'Memuat…' : galat ? '' : kunci ? tampil.length + ' dari ' + semua.length + ' data' : semua.length + ' data'}</p>
          </div>
          <div className="dm-alat">
            <input type="search" placeholder="Cari…" autoComplete="off" aria-label="Cari" value={cari} onChange={(e) => setCari(e.target.value)} />
            {d?.bolehUbah && !galat && (
              <button type="button" className="tombol tombol-utama" onClick={() => setModal({ diubah: null })}>
                + Tambah
              </button>
            )}
          </div>
        </div>
        <p className="dm-catatan">
          {t.catatan}
          {d && !d.bolehUbah && ' Cuma admin yang bisa nambah / ngubah / hapus.'}
        </p>

        {d && galat && <p className="kosong">{galat}</p>}
        {d && !galat && !semua.length && <p className="kosong">Belum ada data.{d.bolehUbah && ' Klik "+ Tambah" buat ngisi.'}</p>}
        {d && !galat && semua.length > 0 && !tampil.length && <p className="kosong">Nggak ada yang cocok sama "{cari.trim()}".</p>}
        {d && !galat && tampil.length > 0 && (
          <ul className="daftar-log">
            {tampil.map((x) => {
              const transaksi = x.dipakai - (x.produk || 0);
              return (
                <li key={x.nama} className="log-item dm-item">
                  <div className="log-kiri">
                    <b className="dm-nama">{x.nama}</b>
                    {x.keterangan && <small>{x.keterangan}</small>}
                    <span className="dm-label-wadah">
                      {tab === 'produkReksadana' && <span className="label">{x.jenisReksadana || 'tanpa jenis'}</span>}
                      {tab === 'jenisTransaksi' &&
                        (x.arah === 'Masuk' ? <span className="label plus">Masuk +</span> : x.arah === 'Keluar' ? <span className="label minus">Keluar −</span> : <span className="label">tanpa arah</span>)}
                      {tab === 'jenisReksadana' && !!x.produk && <span className="label">{x.produk} produk</span>}
                      {transaksi > 0 && <span className="label">dipakai {transaksi} transaksi</span>}
                    </span>
                  </div>
                  {d.bolehUbah && (
                    <span className="aksi-mini">
                      <button type="button" className="tombol-mini" onClick={() => setModal({ diubah: x })}>
                        Ubah
                      </button>
                      {x.dipakai ? (
                        <button type="button" className="tombol-mini hapus" disabled title="Masih dipakai, jadi nggak bisa dihapus">
                          Hapus
                        </button>
                      ) : (
                        <TombolHapus onHapus={() => hapus(x)} />
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {modal && (
        <ModalMaster
          tab={tab}
          diubah={modal.diubah}
          jenisReksadana={d?.jenisReksadana || []}
          onTutup={() => setModal(null)}
          onTersimpan={(teks) => {
            setModal(null);
            setPesan({ teks, sukses: true });
            data.muatUlang();
          }}
        />
      )}
    </div>
  );
}
