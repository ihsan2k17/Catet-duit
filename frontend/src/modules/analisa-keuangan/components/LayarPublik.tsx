import { Suspense, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { MemuatHalaman } from '@/shared/ui/LayarMuat';
import { PilihAnalisaModal } from './PilihAnalisaModal';
import '../analisa.css';

/**
 * Layar Analisa Keuangan buat yang BELUM login: bar atas (‹ Login · judul · Menu lain) + isi alatnya.
 * Yang udah login buka alat yang sama lewat sidebar (di dalam kerangka app biasa).
 */
interface Props {
  Halaman: ComponentType | LazyExoticComponent<ComponentType>;
  keyHalaman: string;
  onKeLogin: () => void;
  onPilih: (key: string) => void;
}

export function LayarPublik({ Halaman, keyHalaman, onKeLogin, onPilih }: Props) {
  const [pilih, setPilih] = useState(false);
  return (
    <div className="layar-publik">
      <header className="publik-kepala">
        <button type="button" className="tombol tombol-garis terang kecil" onClick={onKeLogin}>
          ‹ Login
        </button>
        <b>Analisa Keuangan</b>
        <button type="button" className="tombol tombol-garis terang kecil" onClick={() => setPilih(true)}>
          Menu lain
        </button>
      </header>
      <main className="publik-isi">
        <Suspense fallback={<MemuatHalaman />}>
          <Halaman key={keyHalaman} />
        </Suspense>
      </main>
      {pilih && (
        <PilihAnalisaModal
          onTutup={() => setPilih(false)}
          onPilih={(key) => {
            setPilih(false);
            onPilih(key);
          }}
        />
      )}
    </div>
  );
}
