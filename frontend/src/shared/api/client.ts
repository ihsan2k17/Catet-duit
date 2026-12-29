/**
 * Satu-satunya pintu ke Apps Script (src/core/api.router.js → doPost).
 * Halaman nggak manggil ini langsung: lewat file *.service.ts di modulnya masing-masing.
 *
 *   panggil('login', email, password)        → fungsi publik (belum login)
 *   panggilSesi('ambilDashboard', mode, p)   → token login otomatis jadi argumen pertama
 *
 * Request sengaja pakai Content-Type text/plain dan tanpa header tambahan: Apps Script nggak bisa
 * ngejawab "preflight" CORS (request OPTIONS), jadi request-nya harus tetap "sederhana".
 */
import { ambilToken } from '@/shared/auth/sesi';

const API_URL = import.meta.env.VITE_API_URL || '';

/** Nama event yang dikirim kalau server bilang sesi udah nggak berlaku. App.tsx dengerin ini → logout. */
export const EVENT_SESI_HABIS = 'catetduit:sesi-habis';

interface BalikanApi<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export class ApiError extends Error {}

/** Panggil fungsi server yang nggak butuh login. */
export async function panggil<T = unknown>(aksi: string, ...args: unknown[]): Promise<T> {
  if (!API_URL) {
    throw new ApiError('VITE_API_URL belum diisi. Salin frontend/.env.example jadi .env.local terus isi URL /exec.');
  }

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ aksi, args }),
      redirect: 'follow', // /exec Apps Script selalu belok (302) ke script.googleusercontent.com
    });
  } catch {
    throw new ApiError('Nggak bisa nyambung ke server. Cek internet lu, terus coba lagi.');
  }

  if (!res.ok) throw new ApiError('Server error (' + res.status + '). Coba lagi bentar.');

  let isi: BalikanApi<T>;
  try {
    isi = (await res.json()) as BalikanApi<T>;
  } catch {
    // Biasanya karena deployment Apps Script belum "Anyone" → yang balik halaman login Google, bukan JSON
    throw new ApiError('Balikan server bukan JSON. Cek deployment Apps Script: akses harus "Anyone".');
  }

  if (!isi.ok) throw new ApiError(isi.error || 'Server nolak permintaan ini.');
  return isi.data as T;
}

/**
 * Panggil fungsi server yang butuh login. Token diambil sendiri dari sesi.
 * Kalau server bilang sesi habis → kirim event EVENT_SESI_HABIS (app otomatis balik ke layar login).
 */
export async function panggilSesi<T = unknown>(aksi: string, ...args: unknown[]): Promise<T> {
  try {
    return await panggil<T>(aksi, ambilToken() || '', ...args);
  } catch (err) {
    if (errorSesiHabis(err)) window.dispatchEvent(new CustomEvent(EVENT_SESI_HABIS));
    throw err;
  }
}

/** Error yang artinya sesi login udah nggak berlaku → harus login ulang. */
export function errorSesiHabis(err: unknown): boolean {
  return err instanceof Error && /Sesi habis|login ulang|nonaktif/i.test(err.message);
}

/** Pesan error yang aman ditampilin ke user. */
export function pesanError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
