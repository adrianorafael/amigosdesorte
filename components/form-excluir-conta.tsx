'use client';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { excluirMinhaConta } from '@/actions/conta';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { IconeLixeira } from './icones';

type GrupoQueOrganizo = { id: string; nome: string; candidatos: { usuarioId: string; apelido: string }[] };

/**
 * RN-38: "Excluir minha conta" (botão ou linha vermelha) abre um <dialog> modal com o que acontece,
 * a escolha de quem assume cada grupo e a confirmação digitando EXCLUIR.
 */
export function FormExcluirConta({ grupos, explicacao, comoLinha = false }: { grupos: GrupoQueOrganizo[]; explicacao?: React.ReactNode; comoLinha?: boolean }) {
  const [estado, acao] = useActionState(excluirMinhaConta, null);
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState('');
  const dialogo = useRef<HTMLDialogElement>(null);
  const linha = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  useEffect(() => {
    if (aberto && dialogo.current && !dialogo.current.open) dialogo.current.showModal();
  }, [aberto]);
  function fechar() {
    setAberto(false);
    setDigitado('');
    linha.current?.focus();
  }
  const pode = digitado.trim().toUpperCase() === 'EXCLUIR';
  return (
    <>
      {comoLinha ? (
        <button ref={linha} type="button" className="linha-conta perigo" onClick={() => setAberto(true)}>
          <IconeLixeira /><span className="nm">Excluir minha conta</span>
        </button>
      ) : (
        <button ref={linha} type="button" className="btn btn-red" onClick={() => setAberto(true)}>Excluir minha conta</button>
      )}
      {aberto && (
        <dialog ref={dialogo} className="dialogo-confirmar dialogo-excluir-conta" aria-labelledby={idTitulo} onClose={fechar}>
          <form action={acao} className="pilha" noValidate>
            <h2 className="slab h3" id={idTitulo}>Excluir minha conta?</h2>
            {explicacao}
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
            <div className="acoes">
              <button type="button" className="btn btn-outline" onClick={() => dialogo.current?.close()}>Cancelar</button>
              {pode ? (
                <BotaoEnviar className="btn btn-red" enviando="Excluindo">Excluir para sempre</BotaoEnviar>
              ) : (
                <button type="button" className="btn btn-red" disabled aria-disabled>Excluir para sempre</button>
              )}
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
