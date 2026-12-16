'use client';
import { useActionState, useState } from 'react';
import { excluirMinhaConta } from '@/actions/conta';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

type GrupoQueOrganizo = { id: string; nome: string; candidatos: { usuarioId: string; apelido: string }[] };

/** RN-38: escolher quem assume cada grupo e confirmar digitando EXCLUIR. */
export function FormExcluirConta({ grupos }: { grupos: GrupoQueOrganizo[] }) {
  const [estado, acao] = useActionState(excluirMinhaConta, null);
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState('');
  if (!aberto) {
    return <button type="button" className="btn btn-red" onClick={() => setAberto(true)}>Excluir minha conta</button>;
  }
  const pode = digitado.trim().toUpperCase() === 'EXCLUIR';
  return (
    <form action={acao} className="cartao pilha" noValidate>
      <MensagemDoFormulario estado={estado} />
      {grupos.length > 0 && (
        <fieldset className="pilha" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label">Grupos que você organiza</legend>
          {grupos.map((g) => (
            <div className="field" key={g.id}>
              <label className="label" htmlFor={`assumir-${g.id}`}>Quem assume {g.nome}</label>
              {g.candidatos.length ? (
                <select id={`assumir-${g.id}`} name={`assumir:${g.id}`} className="input" defaultValue={g.candidatos[0]?.usuarioId}>
                  {g.candidatos.map((c) => <option key={c.usuarioId} value={c.usuarioId}>{c.apelido}</option>)}
                  <option value="excluir">Ninguém: excluir o grupo</option>
                </select>
              ) : (
                <p className="hint" id={`assumir-${g.id}`}>Você está sozinho neste grupo, então ele será excluído.</p>
              )}
            </div>
          ))}
        </fieldset>
      )}
      <div className="field">
        <label className="label" htmlFor="confirmacao-conta">Para confirmar, digite EXCLUIR</label>
        <input id="confirmacao-conta" name="confirmacao" className="input" autoComplete="off" value={digitado} onChange={(e) => setDigitado(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {pode ? (
          <BotaoEnviar className="btn btn-red" enviando="Excluindo">Excluir para sempre</BotaoEnviar>
        ) : (
          <button type="button" className="btn btn-red" disabled aria-disabled>Excluir para sempre</button>
        )}
        <button type="button" className="btn btn-outline" onClick={() => setAberto(false)}>Voltar</button>
      </div>
    </form>
  );
}
