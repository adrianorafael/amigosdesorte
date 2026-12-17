'use client';
import { useActionState, useEffect, useRef } from 'react';
import { enviarMensagemPrivada } from '@/actions/mensagens-privadas';
import { BotaoEnviar } from './botao-enviar';

/** Campo da conversa com nome. A outra pessoa vai no formulário e o servidor a confere. */
export function FormMensagemPrivada({ grupoId, para, placeholder }: { grupoId: string; para: string; placeholder: string }) {
  const [estado, acao] = useActionState(enviarMensagemPrivada, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={acao}>
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="para" value={para} />
      <label className="sr-only" htmlFor="mensagem">{placeholder}</label>
      <div className="post">
        <input id="mensagem" name="texto" className="input" placeholder={placeholder} maxLength={500} required />
        <BotaoEnviar enviando="Enviando">Enviar mensagem</BotaoEnviar>
      </div>
      <p className="erro" aria-live="polite">{estado && 'erro' in estado ? estado.erro : ''}</p>
    </form>
  );
}
