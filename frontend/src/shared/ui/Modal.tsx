import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Ikon } from './Ikon';

/**
 * Popup (dialog). Ditaruh langsung di <body> (portal), jadi nggak kepotong / ketutup elemen lain.
 * Selama kebuka: isi app di belakangnya nggak bisa diklik / difokus (inert), halaman nggak ikut ke-scroll.
 * Tutup lewat tombol ×, klik area gelap, atau Esc. Abis ditutup, fokus balik ke tombol yang ngebuka.
 * Isian yang harus langsung difokus pas popup kebuka: kasih atribut data-fokus.
 */
interface Props {
  judul: string;
  sub?: string;
  onTutup: () => void;
  children: ReactNode;
  lebar?: 'sedang' | 'lebar';
}

export function Modal({ judul, sub, onTutup, children, lebar = 'sedang' }: Props) {
  const idJudul = useId();
  const kotak = useRef<HTMLDivElement>(null);
  const tutupTerbaru = useRef(onTutup);
  tutupTerbaru.current = onTutup;

  useEffect(() => {
    const asal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.getElementById('root');
    root?.setAttribute('inert', '');
    const overflowLama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Fokus awal: elemen yang ditandain data-fokus (mis. isian pertama), kalau nggak ada → tombol ×
    (kotak.current?.querySelector<HTMLElement>('[data-fokus]') || kotak.current?.querySelector<HTMLElement>('.modal-tutup'))?.focus();

    function tekan(e: KeyboardEvent) {
      if (e.key === 'Escape') tutupTerbaru.current();
    }
    document.addEventListener('keydown', tekan);
    return () => {
      document.removeEventListener('keydown', tekan);
      root?.removeAttribute('inert');
      document.body.style.overflow = overflowLama;
      if (asal && document.body.contains(asal)) asal.focus();
    };
  }, []);

  return createPortal(
    <div className="modal">
      <div className="modal-latar" onClick={() => tutupTerbaru.current()} />
      <div className={'modal-kotak ' + lebar} role="dialog" aria-modal="true" aria-labelledby={idJudul} ref={kotak}>
        <div className="modal-kepala">
          <div>
            <h2 id={idJudul}>{judul}</h2>
            {sub && <p className="sub">{sub}</p>}
          </div>
          <button type="button" className="tombol-ikon modal-tutup" onClick={() => tutupTerbaru.current()} aria-label="Tutup">
            <Ikon nama="tutup" />
          </button>
        </div>
        <div className="modal-isi">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
