import type { FileKirim } from '@/shared/types';

/** PDF / gambar yang nggak bisa dikecilin: maks 5 MB */
const MAKS_ASLI = 5 * 1024 * 1024;

/** File / Blob → base64 (tanpa awalan "data:...;base64,"). */
export function keBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('File-nya nggak bisa dibaca.'));
    r.readAsDataURL(blob);
  });
}

/** Kecilin gambar (sisi terpanjang maks `sisiMaks` px, jadi JPEG) biar cepet dikirim. Hasil: base64. */
export function kecilkanGambar(file: Blob, sisiMaks = 1600, kualitas = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const skala = Math.min(1, sisiMaks / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * skala));
      c.height = Math.max(1, Math.round(img.naturalHeight * skala));
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('nggak didukung'));
      ctx.fillStyle = '#fff'; // PNG transparan jadi latar putih
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', kualitas).split(',')[1]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('gambar nggak bisa dibuka'));
    };
    img.src = url;
  });
}

/**
 * Siapin foto / PDF buat dikirim ke server.
 * Gambar dikecilin dulu; kalau browser nggak bisa, kirim aslinya (asal formatnya umum & nggak kegedean).
 */
export async function siapkanFile(file: File, opsi: { bolehPdf?: boolean; sisiMaks?: number; kualitas?: number } = {}): Promise<FileKirim> {
  const tipe = String(file.type || '').toLowerCase();
  const nama = file.name || 'gambar';
  if (tipe === 'application/pdf' && opsi.bolehPdf) {
    if (file.size > MAKS_ASLI) throw new Error('PDF kegedean (maks 5 MB).');
    return { nama, tipe, data: await keBase64(file) };
  }
  if (!tipe.startsWith('image/')) throw new Error(opsi.bolehPdf ? 'Pakai foto (JPG/PNG) atau PDF ya.' : 'Pakai gambar (JPG/PNG) ya.');
  try {
    return { nama, tipe: 'image/jpeg', data: await kecilkanGambar(file, opsi.sisiMaks, opsi.kualitas) };
  } catch {
    if (file.size > MAKS_ASLI || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(tipe)) {
      throw new Error('Gambar ini nggak bisa dibaca. Coba foto ulang, atau pakai JPG/PNG.');
    }
    return { nama, tipe, data: await keBase64(file) };
  }
}
