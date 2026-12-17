'use client';
import { useActionState } from 'react';
import { adicionarCelulares } from '@/actions/celulares';
import { Campo } from '../campo';
import { BotaoEnviar } from '../botao-enviar';

/**
 * RF-233: um celular por vez ou vários colados (um por linha, ou separados por vírgula).
 * Os números com problema voltam para o campo, cada um com o motivo na mensagem.
 */
export function FormAdicionarCelulares({ grupoId }: { grupoId: string }) {
  const [estado, acao] = useActionState(adicionarCelulares, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate className="pilha">
      <input type="hidden" name="grupoId" value={grupoId} />
      <Campo id="celulares" rotulo="Celulares" erro={erros.celulares}
        dica="Com DDD, um por linha. Pode colar vários de uma vez.">
        {(p) => (
          // A chave nova a cada resposta devolve ao campo só os números com problema.
          <textarea key={JSON.stringify(estado)} {...p} name="celulares" className="input" rows={3}
            inputMode="tel" autoComplete="off" defaultValue={erros.resto ?? ''} />
        )}
      </Campo>
      <div aria-live="polite" role="status">
        {estado && 'erro' in estado && estado.erro ? <p className="alerta">{estado.erro}</p> : null}
        {estado?.ok ? <p className="sucesso">{estado.dados}</p> : null}
      </div>
      <div className="acoes-form">
        <BotaoEnviar enviando="Adicionando">Adicionar à lista</BotaoEnviar>
      </div>
    </form>
  );
}
