'use client';
import { useFormStatus } from 'react-dom';

/** Botão de formulário que se desabilita e troca o texto enquanto envia. */
export function BotaoEnviar({
  children,
  enviando,
  className = 'btn btn-gold',
  name,
  value,
}: {
  children: React.ReactNode;
  enviando: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending} name={name} value={value}>
      {pending ? enviando : children}
    </button>
  );
}
