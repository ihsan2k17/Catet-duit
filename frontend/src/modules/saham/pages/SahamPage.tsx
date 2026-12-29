import { useState } from 'react';
import { useMuat } from '@/shared/hooks/useMuat';
import { ModalUploadExcel } from '@/shared/ui/ModalUploadExcel';
import { ModalTransaksiSaham } from '../components/ModalTransaksiSaham';
import { RiwayatSaham } from '../components/RiwayatSaham';
import { sahamService } from '../saham.service';
import { unduhHasil, unduhTemplate } from '../utils/excel';
import { cekMaster, petaArah } from '../utils/master';
import '../saham.css';

type Pesan = { teks: string; sukses?: boolean };

/** Transaksi Saham: riwayat + "+ Tambah record" (bisa dari screenshot order) + "Upload transaksi saham" (Excel). */
export default function SahamPage() {
  const data = useMuat(() => sahamService.semua(), []);
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [modal, setModal] = useState<null | 'tambah' | 'upload'>(null);

  const d = data.data;
  const arah = petaArah(d?.jenis || []);
  // Saran RDN dari riwayat (yang paling baru dipakai di atas)
  const daftarRdn = [...new Set((d?.daftar || []).map((t) => t.rekeningDanaNasabah).filter(Boolean))];

  function tersimpan(teks: string) {
    setModal(null);
    setPesan({ teks, sukses: true });
    data.muatUlang();
  }

  return (
    <div className="st">
      <div className="kepala-halaman">
        <h1>Transaksi Saham</h1>
        <div className="tombol-kepala">
          <button type="button" className="tombol" onClick={() => setModal('upload')}>
            Upload transaksi saham
          </button>
          <button type="button" className="tombol tombol-utama" onClick={() => setModal('tambah')}>
            + Tambah record
          </button>
        </div>
      </div>
      <p className={'pesan' + (pesan.sukses ? ' sukses' : '')} role="status">
        {data.error || pesan.teks}
      </p>

      <RiwayatSaham daftar={d ? d.daftar : null} arah={arah} />

      {modal === 'tambah' && (
        <ModalTransaksiSaham jenisAwal={d ? d.jenis : null} sahamAwal={d ? d.saham : null} galat={d?.galat || []} daftarRdn={daftarRdn} onTersimpan={tersimpan} onTutup={() => setModal(null)} />
      )}
      {modal === 'upload' && (
        <ModalUploadExcel
          judul="Upload transaksi saham"
          peringatan={cekMaster(d ? d.jenis : null, d ? d.saham : null, d?.galat || [])}
          keterangan={
            <p>
              Isi satu transaksi per baris di sheet <b>Transaksi</b>. Kolom <code>jenis</code> sama <code>jenis saham</code> udah ada pilihannya (dari master). Tanggal
              boleh 17/12/2026 atau 2026-12-17, <code>ppn</code> boleh kosong. Tahun, total harga, sama user diisi otomatis.
            </p>
          }
          onTemplate={() => unduhTemplate(d?.jenis || [], d?.saham || [])}
          kirim={(file) => sahamService.upload(file)}
          onUnduhHasil={unduhHasil}
          onBerhasil={(res) => {
            setPesan({ teks: res.pesan, sukses: true });
            data.muatUlang();
          }}
          onTutup={() => setModal(null)}
        />
      )}
    </div>
  );
}
