'use client';
import { useState } from 'react';
import { mascararCelular } from '@/lib/celular';

/**
 * Celular com a máscara `(00) 00000-0000` enquanto a pessoa digita, teclado numérico e o
 * 0 inicial recusado já ao digitar (RN-228). O servidor valida de novo.
 */
export function CampoCelular(props: { id: string; name: string; defaultValue?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const [valor, setValor] = useState(mascararCelular(props.defaultValue ?? ''));
  return (
    <input id={props.id} name={props.name} className="input" type="tel" inputMode="numeric" autoComplete="tel-national"
      placeholder="(00) 00000-0000" maxLength={15} value={valor} onChange={(e) => setValor(mascararCelular(e.target.value))}
      aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']} required />
  );
}
