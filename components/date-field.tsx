'use client';

import { useEffect, useRef, useState } from 'react';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function isoToDigits(iso: string | null | undefined): string {
  const value = (iso ?? '').trim();
  // Из базы дата приходит как «2026-12-03», из макета — как «03.12.2026».
  // В поле нужен порядок дд.мм.гггг, поэтому год уходит в конец.
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (isoMatch) return `${isoMatch[3]}${isoMatch[2]}${isoMatch[1]}`;
  return value.replace(/\D/g, '').slice(0, 8);
}

/** 2 → «2», 23 → «23.», 231 → «23.1», 2312 → «23.12.», 23122026 → «23.12.2026» */
function maskDigits(digits: string): string {
  let out = digits.slice(0, 2);
  if (digits.length >= 2) out += '.';
  if (digits.length > 2) out += digits.slice(2, 4);
  if (digits.length >= 4) out += '.';
  if (digits.length > 4) out += digits.slice(4, 8);
  return out;
}

function digitsToIso(digits: string): string {
  if (digits.length !== 8) return '';
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return '';
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Поле даты: маска дд.мм.гггг, проверка и кнопка календаря */
export default function DateField({
  name,
  defaultValue,
  disabled,
  required = false,
}: {
  name: string;
  defaultValue?: string | null;
  disabled?: boolean;
  required?: boolean;
}) {
  const [digits, setDigits] = useState(isoToDigits(defaultValue));
  const [touched, setTouched] = useState(false);
  const native = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const text = maskDigits(digits);
  const iso = digitsToIso(digits);
  const bad = digits.length > 0 && !iso;

  useEffect(() => {
    input.current?.setCustomValidity(bad ? 'Введите дату в формате дд.мм.гггг' : '');
  }, [bad]);

  const showError = touched && bad;

  return (
    <div>
      <div style={{ position: 'relative' }}>
        <input
          ref={input}
          className={`input${showError ? ' input-error' : ''}`}
          type="text"
          inputMode="numeric"
          name={`${name}Text`}
          placeholder="дд.мм.гггг"
          value={text}
          onChange={(e) => {
            setDigits(e.target.value.replace(/\D/g, '').slice(0, 8));
          }}
          onKeyDown={(e) => {
            // Backspace в конце убирает цифру, а не «застревает» на добавленной точке
            if (
              e.key === 'Backspace' &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.altKey &&
              e.currentTarget.selectionStart === e.currentTarget.selectionEnd &&
              e.currentTarget.selectionStart === e.currentTarget.value.length
            ) {
              e.preventDefault();
              setDigits((prev) => prev.slice(0, -1));
            }
          }}
          onBlur={() => setTouched(true)}
          onInvalid={() => setTouched(true)}
          required={required}
          disabled={disabled}
          aria-invalid={showError}
          style={{ paddingRight: 36 }}
        />
        <input type="hidden" name={name} value={iso} />
        <button
          type="button"
          className="icon-btn"
          onClick={() => {
            const el = native.current as (HTMLInputElement & { showPicker?: () => void }) | null;
            if (!el) return;
            if (el.showPicker) el.showPicker();
            else el.click();
          }}
          disabled={disabled}
          aria-label="Выбрать дату"
          title="Выбрать дату"
          style={{
            position: 'absolute',
            right: 4,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 28,
            height: 28,
          }}
        >
          <svg className="ic" style={{ width: 15, height: 15 }}>
            <use href="#i-calendar" />
          </svg>
        </button>
        <input
          ref={native}
          type="date"
          value={iso}
          onChange={(e) => {
            setDigits(isoToDigits(e.target.value));
          }}
          tabIndex={-1}
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 1,
            height: 1,
            opacity: 0,
            pointerEvents: 'none',
          }}
        />
      </div>
      {showError && (
        <span className="field-error">Введите дату в формате дд.мм.гггг</span>
      )}
    </div>
  );
}
