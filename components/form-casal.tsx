'use client';
import { useActionState } from 'react';
import { salvarCasal } from '@/actions/conteudo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

export function FormCasal({ grupoId, pessoas }: { grupoId: string; pessoas: { id: string; apelido: string }[] }) {
  const [estado, acao] = useActionState(salvarCasal, null);
  return (
    <form action={acao} className="pilha">
      <input type="hidden" name="grupoId" value={grupoId} />
      <div className="grade-2">
        {(['pessoaA', 'pessoaB'] as const).map((campo, i) => (
          <div className="field" key={campo}>
            <label className="label" htmlFor={campo}>{i === 0 ? 'Primeira pessoa' : 'Segunda pessoa'}</label>
            <select id={campo} name={campo} className="input" defaultValue="">
              <option value="" disabled>Escolha</option>
              {pessoas.map((p) => <option key={p.id} value={p.id}>{p.apelido}</option>)}
            </select>
          </div>
        ))}
      </div>
      <BotaoEnviar className="btn btn-green" enviando="Salvando">Marcar o casal</BotaoEnviar>
      <MensagemDoFormulario estado={estado} sucesso="Casal marcado." />
    </form>
  );
}
