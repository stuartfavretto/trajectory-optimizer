import { useEffect, useId, useRef, useState } from 'react';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
}

function trim(value: number, digits: number): string {
  return String(Number(value.toFixed(digits)));
}

function format(value: number, decimals?: number): string {
  if (!Number.isFinite(value)) return '';
  if (decimals !== undefined) return value.toFixed(decimals);
  const abs = Math.abs(value);
  if (abs >= 1000) return value.toFixed(0);
  if (abs >= 10) return trim(value, 1);
  return trim(value, 2);
}

export function NumberField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step,
  decimals,
}: NumberFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => format(value, decimals));

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setText(format(value, decimals));
    }
  }, [value, decimals]);

  return (
    <Field className="gap-1.5">
      <FieldLabel
        htmlFor={id}
        className="text-sm leading-none font-medium text-foreground"
      >
        {label}
      </FieldLabel>
      <InputGroup className="h-8 rounded-[10px] border-border bg-[#262626]/30 shadow-none">
        <InputGroupInput
          ref={inputRef}
          id={id}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          className="h-8 px-2.5 text-sm tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
        {unit && (
          <InputGroupAddon
            align="inline-end"
            className="pointer-events-none py-0 pr-2.5 pl-1"
          >
            <InputGroupText className="text-xs text-muted-foreground">
              {unit}
            </InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Field>
  );
}
