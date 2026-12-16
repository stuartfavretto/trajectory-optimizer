import { useEffect, useId, useRef, useState } from 'react';
import { cn } from 'cn';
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
  wide,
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
    <Field className={cn('gap-1.5', wide && 'sm:col-span-2')}>
      <FieldLabel
        htmlFor={id}
        className="text-xs leading-tight font-medium text-muted-foreground"
      >
        {label}
      </FieldLabel>
      <InputGroup className="h-10 bg-background/40">
        <InputGroupInput
          ref={inputRef}
          id={id}
          type="number"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          className="tabular-nums"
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
          <InputGroupAddon align="inline-end" className="pointer-events-none pl-1">
            <InputGroupText className="text-xs">{unit}</InputGroupText>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Field>
  );
}
