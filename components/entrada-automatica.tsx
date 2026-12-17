'use client';
import { useActionState, useEffect, useRef } from 'react';
import Link from '@/components/link';
import { entrarNoGrupo } from '@/actions/convite';
import { BotaoEnviar } from './botao-enviar';
import { rota } from '@/lib/rotas';

/** Dispara a entrada ao carregar; o botão serve para quem está sem JavaScript (RN-11). */
export function EntradaAutomatica() {
  const [estado, acao, enviando] = useActionState(entrarNoGrupo, null);
  const form = useRef<HTMLFormElement>(null);
  const disparado = useRef(false);
  useEffect(() => {
    if (!disparado.current) {
      disparado.current = true;
      form.current?.requestSubmit();
    }
  }, []);
  if (estado && 'erro' in estado) {
    return (
      <div className="pilha" role="alert">
        <p className="alerta">{estado.erro}</p>
        <Link className="btn btn-gold" href={rota.grupos()}>Ir para Meus grupos</Link>
      </div>
    );
  }
  return (
    <form ref={form} action={acao} className="pilha">
      <p aria-live="polite">{enviando ? 'Entrando no grupo' : 'Toque no botão para entrar no grupo.'}</p>
      <BotaoEnviar enviando="Entrando no grupo">Entrar no grupo</BotaoEnviar>
    </form>
  );
}
