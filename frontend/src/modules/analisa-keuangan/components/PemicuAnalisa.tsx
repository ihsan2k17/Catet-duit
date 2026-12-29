import { useState } from 'react';
import { PilihAnalisaModal } from './PilihAnalisaModal';
import '../analisa.css';

/** Tombol "📊 Analisa Keuangan" di kanan atas layar login / daftar → popup pilih alat. */
export function PemicuAnalisa({ onPilih }: { onPilih: (key: string) => void }) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      <button type="button" className="pemicu-analisa" onClick={() => setBuka(true)}>
        <span aria-hidden="true">📊</span> Analisa Keuangan
      </button>
      {buka && (
        <PilihAnalisaModal
          onTutup={() => setBuka(false)}
          onPilih={(key) => {
            setBuka(false);
            onPilih(key);
          }}
        />
      )}
    </>
  );
}
