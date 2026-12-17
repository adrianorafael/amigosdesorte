'use client';
import { useActionState } from 'react';
import { convidarResponsavel } from '@/actions/kids-cuidado';
import type { Candidato } from '@/lib/dados/kids-cuidado';
import { BotaoEnviar } from './botao-enviar';
import { Campo } from './campo';
import { MensagemDoFormulario } from './mensagem-do-formulario';

/**
 * RF-084: o responsável escolhe outra pessoa do grupo para dividir o cuidado da criança.
 * A escolha é uma lista dos participantes; o convite chega à pessoa nos avisos.
 */
export function DividirCuidado({ grupoId, criancaId, nome, candidatos }: { grupoId: string; criancaId: string; nome: string; candidatos: Candidato[] }) {
  const [estado, acao] = useActionState(convidarResponsavel, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} className="pilha" noValidate>
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="criancaId" value={criancaId} />
      <Campo id="convidadoId" rotulo="Quem vai cuidar junto" dica="A pessoa recebe o convite nos avisos e aceita ou recusa." erro={erros.convidadoId}>
        {(p) => (
          <select {...p} name="convidadoId" className="input" defaultValue="" required>
            <option value="" disabled>Escolha uma pessoa do grupo</option>
            {candidatos.map((c) => <option key={c.usuarioId} value={c.usuarioId}>{c.apelido}</option>)}
          </select>
        )}
      </Campo>
      <MensagemDoFormulario estado={estado && !estado.ok ? estado : null} />
      {estado?.ok && <p className="sucesso" role="status">{estado.dados}</p>}
      <BotaoEnviar className="btn btn-green" enviando="Enviando">{`Dividir o cuidado de ${nome}`}</BotaoEnviar>
    </form>
  );
}
