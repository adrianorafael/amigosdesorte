'use client';
import { useActionState } from 'react';
import { completarContaComGoogle, entrarCom } from '@/actions/conta';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { NOME_DO_PROVEDOR, PROVEDORES_ATIVOS } from '@/lib/provedores';

const Google = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
);
const Facebook = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#1877F2"/><path fill="#fff" d="M26.7 44V30.3h4.6l.7-5.4h-5.3v-3.4c0-1.6.4-2.6 2.6-2.6h2.8v-4.8c-.5-.1-2.2-.2-4.1-.2-4.1 0-6.9 2.5-6.9 7.1v3.9h-4.6v5.4h4.6V44z"/></svg>
);
const Microsoft = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#F25022" d="M6 6h17v17H6z"/><path fill="#7FBA00" d="M25 6h17v17H25z"/><path fill="#00A4EF" d="M6 25h17v17H6z"/><path fill="#FFB900" d="M25 25h17v17H25z"/></svg>
);

/** Ícone de cada provedor. Só aparecem os de `PROVEDORES_ATIVOS`. */
const ICONES: Record<keyof typeof NOME_DO_PROVEDOR, React.ReactNode> = { google: <Google />, facebook: <Facebook />, azure: <Microsoft /> };

/** Um botão por provedor de `PROVEDORES_ATIVOS`. */
export function BotoesDeLogin() {
  const [estado, acao] = useActionState(entrarCom, null);
  return (
    <form action={acao}>
      <MensagemDoFormulario estado={estado} />
      {PROVEDORES_ATIVOS.map((valor) => (
        <BotaoEnviar key={valor} className="prov" name="provedor" value={valor} enviando={`Abrindo o ${NOME_DO_PROVEDOR[valor]}`}>
          {ICONES[valor]}Continuar com {NOME_DO_PROVEDOR[valor]}
        </BotaoEnviar>
      ))}
    </form>
  );
}

/** Spec 0004, RF-241: na conta de convidado, liga o Google à mesma conta. */
export function BotaoCompletarComGoogle() {
  const [estado, acao] = useActionState(completarContaComGoogle, null);
  return (
    <form action={acao}>
      <MensagemDoFormulario estado={estado} />
      <BotaoEnviar className="prov" enviando="Abrindo o Google">
        <Google />Completar a conta com Google
      </BotaoEnviar>
    </form>
  );
}
