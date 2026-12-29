import type { ComponentPropsWithRef } from 'react';
import { angka } from '@/shared/utils/format';

/**
 * Isian Rupiah: cuma angka, otomatis dikasih titik ribuan (150000 → 150.000).
 * value null = kosong (beda sama 0). onNilai dapet angka bulat, atau null kalau dikosongin.
 */
interface Props extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'onChange' | 'type'> {
  value: number | null;
  onNilai: (n: number | null) => void;
  besar?: boolean;
}

export function InputRupiah({ value, onNilai, besar, className, ...sisa }: Props) {
  return (
    <div className={'input-rp' + (besar ? ' besar' : '') + (className ? ' ' + className : '')}>
      <span aria-hidden="true">Rp</span>
      <input
        {...sisa}
        inputMode="numeric"
        autoComplete="off"
        placeholder={sisa.placeholder ?? '0'}
        value={value === null ? '' : angka(value)}
        onChange={(e) => {
          const digit = e.target.value.replace(/\D/g, '');
          onNilai(digit === '' ? null : Number(digit));
        }}
      />
    </div>
  );
}
