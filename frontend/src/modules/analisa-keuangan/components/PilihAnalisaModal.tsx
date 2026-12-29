import { KartuPilihan } from '@/shared/ui/KartuPilihan';
import { Modal } from '@/shared/ui/Modal';
import { SUB_ANALISA } from '../analisa.menu';

/** Popup pilih alat Analisa Keuangan (dipakai sebelum login). */
interface Props {
  onPilih: (key: string) => void;
  onTutup: () => void;
}

export function PilihAnalisaModal({ onPilih, onTutup }: Props) {
  return (
    <Modal judul="Analisa Keuangan" sub="Bisa dipakai tanpa login. Pilih alatnya:" onTutup={onTutup}>
      <div className="daftar-pilihan">
        {SUB_ANALISA.map((s) => (
          <KartuPilihan key={s.key} ikon={s.ikon} judul={s.label} ket={s.ket} onClick={() => onPilih(s.key)} />
        ))}
      </div>
    </Modal>
  );
}
