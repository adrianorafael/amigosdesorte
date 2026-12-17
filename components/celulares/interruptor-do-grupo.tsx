'use client';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { mudarEntradaPeloCelularDoGrupo } from '@/actions/celulares';
import { MensagemDoFormulario } from '../mensagem-do-formulario';

function Botao({ ligado }: { ligado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" role="switch" className="interruptor" aria-checked={pending ? !ligado : ligado}
      aria-labelledby="celular-rotulo" aria-describedby="celular-estado" disabled={pending}>
      <span className="interruptor-bolinha" aria-hidden="true" />
    </button>
  );
}

/**
 * RF-232: "Entrar pelo celular" ligado ou desligado. É um formulário: funciona sem
 * JavaScript, e a decisão é do servidor (`exigirOrganizador`).
 */
export function InterruptorDoGrupo({ grupoId, ligado }: { grupoId: string; ligado: boolean }) {
  const [estado, acao] = useActionState(mudarEntradaPeloCelularDoGrupo, null);
  return (
    <form action={acao} className="celulares-interruptor">
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="ligar" value={ligado ? 'nao' : 'sim'} />
      <div className="avisos-navegador-linha">
        <span className="avisos-navegador-rotulo" id="celular-rotulo">Entrar pelo celular</span>
        <Botao ligado={ligado} />
      </div>
      <p className="cap" id="celular-estado">
        {ligado
          ? 'Ligado. A página do convite mostra "Entrar com o celular", e só entra quem tem um número desta lista.'
          : 'Desligado. O convite mostra só a entrada com o Google. A lista fica guardada.'}
      </p>
      <MensagemDoFormulario estado={estado} />
    </form>
  );
}
