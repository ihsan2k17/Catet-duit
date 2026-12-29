import type { ComponentPropsWithRef } from 'react';

/** Isian persen (boleh pakai koma: 5 / 5,5). Nilainya teks; dibaca pakai bacaDesimal() pas Hitung. */
interface Props extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'onChange'> {
  value: string;
  onNilai: (teks: string) => void;
  /** Tampilin "%" di kanan dalam kotak */
  tandaPersen?: boolean;
}

export function InputPersen({ value, onNilai, tandaPersen, className, ...sisa }: Props) {
  const input = (
    <input
      {...sisa}
      className={tandaPersen ? undefined : className}
      inputMode="decimal"
      maxLength={sisa.maxLength ?? 6}
      autoComplete="off"
      value={value}
      onChange={(e) => onNilai(e.target.value.replace(/[^\d.,-]/g, ''))}
    />
  );
  if (!tandaPersen) return input;
  return (
    <div className={'input-persen' + (className ? ' ' + className : '')}>
      {input}
      <span aria-hidden="true">%</span>
    </div>
  );
}
