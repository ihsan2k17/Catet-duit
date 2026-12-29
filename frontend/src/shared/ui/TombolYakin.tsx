import { useEffect, useRef, useState } from 'react';

/**
 * Tombol yang minta konfirmasi: klik pertama → labelYakin, klik kedua (dalam 4 detik) → onYakin.
 * onYakin boleh async; selama jalan tombolnya mati & tulisannya labelSibuk.
 * langsung = true → nggak pakai konfirmasi (mis. "Aktifkan" langsung jalan, "Nonaktifkan" pakai konfirmasi).
 */
interface Props {
  onYakin: () => Promise<unknown> | void;
  label: string;
  labelYakin?: string;
  labelSibuk?: string;
  className?: string;
  langsung?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}

export function TombolYakin({ onYakin, label, labelYakin = 'Yakin?', labelSibuk = 'Menyimpan…', className = 'tombol', langsung, disabled, ariaLabel }: Props) {
  const [yakin, setYakin] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const hidup = useRef(true);

  useEffect(() => {
    hidup.current = true;
    return () => {
      hidup.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);

  async function klik() {
    if (!langsung && !yakin) {
      setYakin(true);
      timer.current = window.setTimeout(() => setYakin(false), 4000);
      return;
    }
    window.clearTimeout(timer.current);
    setYakin(false);
    setSibuk(true);
    try {
      await onYakin();
    } finally {
      if (hidup.current) setSibuk(false);
    }
  }

  return (
    <button type="button" className={className + (yakin ? ' yakin' : '')} disabled={disabled || sibuk} aria-label={ariaLabel} onClick={klik}>
      {sibuk ? labelSibuk : yakin ? labelYakin : label}
    </button>
  );
}
