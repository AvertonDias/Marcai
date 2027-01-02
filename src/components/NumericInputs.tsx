import React, { useEffect, useRef, useState } from 'react';
import {
  integerTextFromDigits,
  integerValueFromDigits,
  moneyTextFromDigits,
  moneyTextFromValue,
  moneyValueFromDigits
} from '../utils/numericInput';

interface BaseProps {
  value: number | '';
  onChange: (value: number | '') => void;
  className?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  min?: number;
  max?: number;
  ariaLabel?: string;
}

// Valor em R$ igual banco: vírgula fixa, digita só números e os
// centavos entram pela direita (123 -> 1,23). Zero some ao focar;
// sair vazio volta para 0.
export const MoneyInput: React.FC<BaseProps> = ({
  value, onChange, className, placeholder = '0,00', required, disabled, ariaLabel
}) => {
  const [text, setText] = useState<string>(() => moneyTextFromValue(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setText(moneyTextFromValue(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        focusedRef.current = true;
        if (value === '' || value === 0) setText('');
        else e.target.select();
      }}
      onBlur={() => {
        focusedRef.current = false;
        if (text === '') {
          onChange(0);
          setText(moneyTextFromValue(0));
        } else {
          setText(moneyTextFromValue(value));
        }
      }}
      onChange={(e) => {
        const nextText = moneyTextFromDigits(e.target.value);
        setText(nextText);
        onChange(moneyValueFromDigits(e.target.value));
      }}
      className={className}
    />
  );
};

// Quantidade inteira: zero some ao focar, vazio vale enquanto digita
// e volta para 0 ao sair. Sem zero preso na frente.
export const IntegerInput: React.FC<BaseProps> = ({
  value, onChange, className, placeholder = '0', required, disabled, min, max, ariaLabel
}) => {
  const [text, setText] = useState<string>(() => (value === '' ? '' : String(value)));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setText(value === '' ? '' : String(value));
  }, [value]);

  const clamp = (n: number) => {
    let out = n;
    if (typeof min === 'number') out = Math.max(min, out);
    if (typeof max === 'number') out = Math.min(max, out);
    return out;
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        focusedRef.current = true;
        if (value === '' || value === 0) setText('');
        else e.target.select();
      }}
      onBlur={() => {
        focusedRef.current = false;
        if (text === '') {
          const zero = clamp(0);
          onChange(zero);
          setText(String(zero));
        } else if (value !== '') {
          const clamped = clamp(value);
          if (clamped !== value) onChange(clamped);
          setText(String(clamped));
        }
      }}
      onChange={(e) => {
        const nextText = integerTextFromDigits(e.target.value);
        setText(nextText);
        onChange(integerValueFromDigits(e.target.value));
      }}
      className={className}
    />
  );
};
