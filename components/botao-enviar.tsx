'use client';
import { useFormStatus } from 'react-dom';
import { useSomenteLeitura } from './somente-leitura';

/** Botão de formulário que se desabilita e troca o texto enquanto envia. Na leitura do administrador, nunca envia. */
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
  const leitura = useSomenteLeitura();
  if (leitura) {
    return <button type="button" className={className} disabled aria-disabled="true">{children}</button>;
  }
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending} name={name} value={value}>
      {pending ? enviando : children}
    </button>
  );
}
