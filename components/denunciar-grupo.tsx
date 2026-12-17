'use client';
import { useActionState, useState } from 'react';
import { denunciarGrupo } from '@/actions/denuncias';
import { BotaoEnviar } from './botao-enviar';

export function DenunciarGrupo({ codigo }: { codigo: string }) {
  const [aberto, setAberto] = useState(false);
  const [estado, acao] = useActionState(denunciarGrupo, null);
  if (estado?.ok) return <p className="sucesso" role="status">Denúncia recebida. Obrigado por avisar.</p>;
  if (!aberto) return <button type="button" className="btn-link" onClick={() => setAberto(true)}>Denunciar este grupo</button>;
  return (
    <form action={acao} className="pilha">
      <input type="hidden" name="codigo" value={codigo} />
      <div className="field">
        <label className="label" htmlFor="motivo">O que há de errado com este grupo? <span className="opcional">(opcional)</span></label>
        <textarea id="motivo" name="motivo" className="input" maxLength={500} />
        <span className="hint">Quem organiza não fica sabendo quem denunciou.</span>
      </div>
      <BotaoEnviar className="btn btn-red" enviando="Enviando">Enviar denúncia</BotaoEnviar>
      <p aria-live="polite" className="erro">{estado && 'erro' in estado ? estado.erro : ''}</p>
    </form>
  );
}
