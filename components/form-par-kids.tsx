'use client';
import { useActionState } from 'react';
import { salvarParKids } from '@/actions/kids';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

/** Quem organiza o Amigos Kids marca um par de crianças que não se tiram (RN-57). */
export function FormParKids({ grupoId, criancas }: { grupoId: string; criancas: { id: string; nome: string }[] }) {
  const [estado, acao] = useActionState(salvarParKids, null);
  return (
    <form action={acao} className="pilha">
      <input type="hidden" name="grupoId" value={grupoId} />
      <div className="grade-2">
        {(['criancaA', 'criancaB'] as const).map((campo, i) => (
          <div className="field" key={campo}>
            <label className="label" htmlFor={campo}>{i === 0 ? 'Primeira criança' : 'Segunda criança'}</label>
            <select id={campo} name={campo} className="input" defaultValue="">
              <option value="" disabled>Escolha</option>
              {criancas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
        ))}
      </div>
      <BotaoEnviar className="btn btn-green" enviando="Salvando">Marcar o par</BotaoEnviar>
      <MensagemDoFormulario estado={estado} sucesso="Par marcado." />
    </form>
  );
}
