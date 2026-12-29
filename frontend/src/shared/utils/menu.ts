import type { MenuItem } from '@/shared/types';

/** Sub menu dari menu `key`. */
export function anakMenu(menu: MenuItem[], key: string): MenuItem[] {
  const hasil: MenuItem[] = [];
  for (const m of menu) {
    if (m.parent === key) hasil.push(m);
  }
  return hasil;
}

/** Induk (grup) dari menu `key`, atau null kalau menu utama. */
export function indukMenu(menu: MenuItem[], key: string): MenuItem | null {
  const item = menu.find((m) => m.key === key);
  if (!item || !item.parent) return null;
  return menu.find((m) => m.key === item.parent) || null;
}

/** Halaman yang beneran dibuka: kalau `key` itu grup, buka sub menu pertamanya. */
export function halamanTujuan(menu: MenuItem[], key: string): string {
  const anak = anakMenu(menu, key);
  return anak.length ? anak[0].key : key;
}
