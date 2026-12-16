'use client';
import { useActionState, useEffect, useRef } from 'react';
import { publicarRecado } from '@/actions/conteudo';
import { BotaoEnviar } from './botao-enviar';

export function FormRecado({ grupoId }: { grupoId: string }) {
  const [estado, acao] = useActionState(publicarRecado, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado?.ok) ref.current?.reset();
  }, [estado]);
  return (
    <form ref={ref} action={acao}>
      <input type="hidden" name="grupoId" value={grupoId} />
      <label className="sr-only" htmlFor="recado">Escrever no mural</label>
      <div className="post">
        <input id="recado" name="texto" className="input" placeholder="Escrever no mural" maxLength={500} required
          aria-describedby={estado && 'erro' in estado ? 'recado-erro' : undefined} />
        <BotaoEnviar enviando="Enviando">Enviar recado</BotaoEnviar>
      </div>
      <p id="recado-erro" className="erro" aria-live="polite">{estado && 'erro' in estado ? estado.erro : ''}</p>
    </form>
  );
}
