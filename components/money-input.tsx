'use client';

import { useState } from 'react';

function format(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Денежное поле: «300000» отображается как «300 000», в форму уходит число */
export default function MoneyInput({
  name,
  defaultValue,
  placeholder = '0',
  required = false,
  disabled = false,
  inputRef,
}: {
  name: string;
  defaultValue?: number | string | null;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const initial = defaultValue === null || defaultValue === undefined ? '' : format(String(defaultValue));
  const [display, setDisplay] = useState(initial);
  const raw = display.replace(/\D/g, '');

  return (
    <>
      <input
        ref={inputRef}
        className="input"
        type="text"
        inputMode="numeric"
        value={display}
        onChange={(e) => setDisplay(format(e.target.value))}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
      />
      <input type="hidden" name={name} value={raw} />
    </>
  );
}
