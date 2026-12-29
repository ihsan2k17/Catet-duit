import { useEffect, useRef, useState } from 'react';

/**
 * Tangkep file yang diseret ke halaman (drag & drop) atau gambar yang ditempel (Ctrl+V),
 * selama komponen yang make hook ini lagi tampil.
 * File yang dijatuhin di luar kotak juga ditangkep, biar browser nggak malah ngebuka file-nya.
 *
 *   const lagiSeret = useFileMasuk((file) => bacaStruk(file), aktif);
 */
export function useFileMasuk(onFile: (file: File) => void, aktif = true): boolean {
  const [lagiSeret, setLagiSeret] = useState(false);
  const onFileTerbaru = useRef(onFile);
  onFileTerbaru.current = onFile;

  useEffect(() => {
    if (!aktif) return;
    const adaFile = (e: DragEvent) => !!e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');

    function seret(e: DragEvent) {
      if (!adaFile(e)) return;
      e.preventDefault();
      setLagiSeret(true);
    }
    function keluar(e: DragEvent) {
      if (!e.relatedTarget) setLagiSeret(false);
    }
    function jatuh(e: DragEvent) {
      if (!adaFile(e)) return;
      e.preventDefault();
      setLagiSeret(false);
      const file = e.dataTransfer?.files[0];
      if (file) onFileTerbaru.current(file);
    }
    function tempel(e: ClipboardEvent) {
      if (!e.clipboardData) return;
      const item = [...e.clipboardData.items].find((i) => i.kind === 'file' && /^image\//.test(i.type));
      const file = item?.getAsFile();
      if (!file) return; // teks biasa tetap nempel normal
      e.preventDefault();
      onFileTerbaru.current(file);
    }

    document.addEventListener('dragover', seret);
    document.addEventListener('dragleave', keluar);
    document.addEventListener('drop', jatuh);
    document.addEventListener('paste', tempel);
    return () => {
      document.removeEventListener('dragover', seret);
      document.removeEventListener('dragleave', keluar);
      document.removeEventListener('drop', jatuh);
      document.removeEventListener('paste', tempel);
      setLagiSeret(false);
    };
  }, [aktif]);

  return lagiSeret;
}
