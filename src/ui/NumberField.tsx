import { useEffect, useRef, useState } from 'react';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  wide?: boolean;
  decimals?: number;
}

function format(value: number, decimals?: number): string {
  if (!Number.isFinite(value)) return '';
  if (decimals !== undefined) return value.toFixed(decimals);
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toFixed(0);
  if (abs >= 100) return value.toFixed(abs % 1 === 0 ? 0 : 1);
  if (abs >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

export function NumberField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step,
  hint,
  wide,
  decimals,
}: NumberFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => format(value, decimals));

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setText(format(value, decimals));
    }
  }, [value, decimals]);

  return (
    <label className={`field${wide ? ' field-wide' : ''}`}>
      <span className="field-label">
        {label}
        {hint && <span className="field-hint">{hint}</span>}
      </span>
      <span className="input-wrap">
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const raw = event.target.value;
            setText(raw);
            const parsed = Number.parseFloat(raw);
            if (Number.isFinite(parsed)) onChange(parsed);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          onBlur={() => {
            const parsed = Number.parseFloat(text);
            if (!Number.isFinite(parsed)) setText(format(value, decimals));
            else setText(format(parsed, decimals));
          }}
        />
        {unit && <span className="input-unit">{unit}</span>}
      </span>
    </label>
  );
}
