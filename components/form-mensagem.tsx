'use client';
import { useActionState, useEffect, useRef } from 'react';
import { enviarMensagemAnonima } from '@/actions/mensagens';
import { BotaoEnviar } from './botao-enviar';

export function FormMensagem({ grupoId, lado, placeholder }: { grupoId: string; lado: string; placeholder: string }) {
  const [estado, acao] = useActionState(enviarMensagemAnonima, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={acao}>
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="lado" value={lado} />
      <label className="sr-only" htmlFor="mensagem">{placeholder}</label>
      <div className="post">
        <input id="mensagem" name="texto" className="input" placeholder={placeholder} maxLength={500} required />
        <BotaoEnviar enviando="Enviando">Enviar mensagem</BotaoEnviar>
      </div>
      <p className="erro" aria-live="polite">{estado && 'erro' in estado ? estado.erro : ''}</p>
    </form>
  );
}
