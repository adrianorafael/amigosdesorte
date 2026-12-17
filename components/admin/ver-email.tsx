'use client';
import { useActionState } from 'react';
import { verEmailDoAtendimento } from '@/actions/admin-atendimentos';
import { BotaoEnviar } from '../botao-enviar';

/** Mostra o e-mail de contato depois de uma ação auditada com motivo. */
export function VerEmail({ id }: { id: number }) {
  const [estado, acao] = useActionState(verEmailDoAtendimento, null);
  if (estado?.ok) {
    return <p className="cartao" role="status">Responda pelo e-mail informado: <strong>{estado.dados.email}</strong></p>;
  }
  return (
    <form action={acao} className="pilha" noValidate>
      <input type="hidden" name="id" value={String(id)} />
      <div className="field">
        <label className="label" htmlFor="ver-email-motivo">Motivo para ver o e-mail</label>
        <textarea id="ver-email-motivo" name="motivo" className="input" minLength={10} maxLength={500} required />
        <span className="hint">Fica na auditoria.</span>
      </div>
      <p aria-live="polite" className="erro">{estado && 'erro' in estado ? estado.erro : ''}</p>
      <BotaoEnviar className="btn btn-outline btn-small" enviando="Abrindo">Ver o e-mail para responder</BotaoEnviar>
    </form>
  );
}
