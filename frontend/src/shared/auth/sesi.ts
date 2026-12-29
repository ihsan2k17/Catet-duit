/**
 * Simpan token login di sessionStorage: hilang pas tab ditutup (sama kayak versi lama).
 * Dibungkus try/catch karena di beberapa mode (mis. private browsing) storage bisa nolak.
 */

const KUNCI = 'catetduit_token';
let tokenMemori: string | null = null;

export function ambilToken(): string | null {
  if (tokenMemori) return tokenMemori;
  try {
    return sessionStorage.getItem(KUNCI);
  } catch {
    return null;
  }
}

export function simpanToken(token: string | null): void {
  tokenMemori = token;
  try {
    if (token) sessionStorage.setItem(KUNCI, token);
    else sessionStorage.removeItem(KUNCI);
  } catch {
    // storage nolak: token tetap ada di memori selama tab kebuka
  }
}
