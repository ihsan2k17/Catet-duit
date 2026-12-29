import { useEffect, useState } from 'react';
import { pesanError } from '@/shared/api/client';
import { useMuat } from '@/shared/hooks/useMuat';
import { ModalUploadExcel } from '@/shared/ui/ModalUploadExcel';
import { TombolHapus } from '@/shared/ui/TombolHapus';
import { DaftarPortfolio } from '../components/DaftarPortfolio';
import { IsiPortfolioView } from '../components/IsiPortfolioView';
import { ModalPortfolio } from '../components/ModalPortfolio';
import { ModalTransaksi } from '../components/ModalTransaksi';
import { reksadanaService } from '../reksadana.service';
import type { MasterReksadana, Portfolio } from '../reksadana.types';
import { unduhHasil, unduhTemplate } from '../utils/excel';
import { cekMaster, MASTER_KOSONG } from '../utils/master';
import '../reksadana.css';

type Pesan = { teks: string; sukses?: boolean };
type ModalAktif = null | { jenis: 'portfolio'; diubah: Portfolio | null } | { jenis: 'transaksi' } | { jenis: 'upload' };

/**
 * Transaksi Reksadana.
 *   Langkah 1: pilih portfolio (atau bikin baru).
 *   Langkah 2: isi portfolio + riwayat → "+ Tambah record" (bisa dari screenshot) / "Upload transaksi" (Excel).
 */
export default function ReksadanaPage() {
  const master = useMuat(() => reksadanaService.master().catch((err) => ({ ...MASTER_KOSONG, galat: ['Data master belum kebaca: ' + pesanError(err)] })), []);
  const daftarPortfolio = useMuat(() => reksadanaService.portfolio(), []);
  const [terpilih, setTerpilih] = useState<Portfolio | null>(null);
  const [pesan, setPesan] = useState<Pesan>({ teks: '' });
  const [modal, setModal] = useState<ModalAktif>(null);

  function pilih(p: Portfolio | null, pesanBaru: Pesan = { teks: '' }) {
    setTerpilih(p);
    setPesan(pesanBaru);
    if (!p) daftarPortfolio.muatUlang();
  }

  return (
    <div className="rd">
      {terpilih ? (
        <IsiPortfolioLangkah
          key={terpilih.portfolioId}
          portfolio={terpilih}
          pesan={pesan}
          setPesan={setPesan}
          onGanti={() => pilih(null)}
          onUbah={() => setModal({ jenis: 'portfolio', diubah: terpilih })}
          onTerhapus={(teks, sukses = true) => {
            // Kartunya langsung dibuang dari daftar (nggak nunggu server), terus daftar dimuat ulang
            daftarPortfolio.setData((d) => (d ? d.filter((x) => x.portfolioId !== terpilih.portfolioId) : d));
            pilih(null, { teks, sukses });
          }}
          onTambah={() => setModal({ jenis: 'transaksi' })}
          onUpload={() => setModal({ jenis: 'upload' })}
          modal={modal}
          tutupModal={() => setModal(null)}
          master={master.data}
          onPortfolioBerubah={setTerpilih}
        />
      ) : (
        <>
          <div className="kepala-halaman">
            <div>
              <h1>Transaksi Reksadana</h1>
              <p className="sub">Pilih portfolio dulu, baru catat transaksinya.</p>
            </div>
            <button type="button" className="tombol tombol-utama" onClick={() => setModal({ jenis: 'portfolio', diubah: null })}>
              + Tambah portfolio
            </button>
          </div>
          <p className={'pesan' + (pesan.sukses ? ' sukses' : '')} role="status">
            {daftarPortfolio.error || pesan.teks}
          </p>
          <DaftarPortfolio daftar={daftarPortfolio.data} onPilih={(p) => pilih(p)} onTambah={() => setModal({ jenis: 'portfolio', diubah: null })} />
        </>
      )}

      {modal?.jenis === 'portfolio' && (
        <ModalPortfolio
          diubah={modal.diubah}
          onTutup={() => setModal(null)}
          onSelesai={(res) => {
            setModal(null);
            daftarPortfolio.muatUlang(); // biar pas balik ke pilihan, daftarnya udah yang terbaru
            if (modal.diubah) {
              setTerpilih({ ...modal.diubah, portfolio: res.portfolio.portfolio, keterangan: res.portfolio.keterangan });
              setPesan({ teks: res.pesan, sukses: true });
            } else {
              // Portfolio baru → langsung dibuka
              pilih(res.portfolio, { teks: res.pesan + ' Sekarang tinggal catat transaksinya.', sukses: true });
            }
          }}
        />
      )}
    </div>
  );
}

interface PropsLangkah {
  portfolio: Portfolio;
  pesan: Pesan;
  setPesan: (p: Pesan) => void;
  onGanti: () => void;
  onUbah: () => void;
  onTerhapus: (pesan: string, sukses?: boolean) => void;
  onTambah: () => void;
  onUpload: () => void;
  modal: ModalAktif;
  tutupModal: () => void;
  master: MasterReksadana | null;
  onPortfolioBerubah: (p: Portfolio) => void;
}

/** Langkah 2. Komponen sendiri biar datanya otomatis dimuat ulang tiap ganti portfolio (key = portfolioId). */
function IsiPortfolioLangkah(props: PropsLangkah) {
  const { portfolio, pesan, setPesan, modal, master } = props;
  const isi = useMuat(() => reksadanaService.isi(portfolio.portfolioId), [portfolio.portfolioId, portfolio.portfolio]);

  // Portfolio udah dihapus (mis. dari tab lain) → balik ke pilihan
  const portfolioHilang = /Portfolio nggak ketemu/.test(isi.error);
  useEffect(() => {
    if (portfolioHilang) props.onTerhapus(isi.error, false);
  }, [portfolioHilang]);

  async function hapus() {
    try {
      const res = await reksadanaService.hapusPortfolio(portfolio.portfolioId);
      if (!res.ok) return setPesan({ teks: res.pesan });
      props.onTerhapus(res.pesan);
    } catch (err) {
      setPesan({ teks: pesanError(err) });
    }
  }

  function tersimpan(teks: string) {
    props.tutupModal();
    setPesan({ teks, sukses: true });
    isi.muatUlang();
  }

  return (
    <>
      <button type="button" className="tombol-kembali" onClick={props.onGanti}>
        ‹ Ganti portfolio
      </button>
      <div className="kepala-halaman">
        <div>
          <h1>{isi.data?.portfolio.portfolio || portfolio.portfolio}</h1>
          {portfolio.keterangan && <p className="sub">{portfolio.keterangan}</p>}
          <div className="aksi-mini kiri">
            <button type="button" className="tombol-mini" onClick={props.onUbah}>
              Ubah
            </button>
            <TombolHapus onHapus={hapus} />
          </div>
        </div>
        <div className="tombol-kepala">
          <button type="button" className="tombol" onClick={props.onUpload}>
            Upload transaksi
          </button>
          <button type="button" className="tombol tombol-utama" onClick={props.onTambah}>
            + Tambah record
          </button>
        </div>
      </div>
      <p className={'pesan' + (pesan.sukses ? ' sukses' : '')} role="status">
        {(portfolioHilang ? '' : isi.error) || pesan.teks}
      </p>

      <IsiPortfolioView isi={isi.data} />

      {modal?.jenis === 'transaksi' && (
        <ModalTransaksi portfolio={portfolio} masterAwal={master} ringkasan={isi.data?.ringkasan || []} onTersimpan={tersimpan} onTutup={props.tutupModal} />
      )}
      {modal?.jenis === 'upload' && (
        <ModalUploadExcel
          judul="Upload transaksi reksadana"
          peringatan={cekMaster(master)}
          keterangan={
            <p>
              Isi satu transaksi per baris di sheet <b>Transaksi</b>. Kolom <code>jenis transaksi</code> sama <code>produk reksadana</code> udah ada pilihannya (dari
              master). NAV &amp; jumlah unit boleh pakai koma, mis. <code>1.234,5678</code>. <code>jumlah unit</code> boleh kosong (dihitung dari jumlah uang ÷ NAV).
              Semua baris masuk ke portfolio <b>{portfolio.portfolio}</b>.
            </p>
          }
          onTemplate={() => unduhTemplate(master || MASTER_KOSONG, portfolio.portfolio)}
          kirim={(file) => reksadanaService.upload(portfolio.portfolioId, file)}
          onUnduhHasil={unduhHasil}
          onBerhasil={(res) => {
            setPesan({ teks: res.pesan, sukses: true });
            isi.muatUlang();
          }}
          onTutup={props.tutupModal}
        />
      )}
    </>
  );
}
