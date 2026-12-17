'use client';
import { useActionState, useId, useRef } from 'react';
import { denunciarItem } from '@/actions/denuncias';
import { BotaoEnviar } from './botao-enviar';
import { useSomenteLeitura } from './somente-leitura';
import { MOTIVOS_DA_DENUNCIA, type TipoDeDenuncia } from './denuncia-no-menu';

type Tipo = TipoDeDenuncia;
const MOTIVOS = MOTIVOS_DA_DENUNCIA;

function IconeBandeira() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 18V3" />
      <path d="M4 3.5h10l-2 3.5 2 3.5H4" />
    </svg>
  );
}

/**
 * Botão pequeno de denunciar, ao lado de tudo que pode ser denunciado (spec 0003, fatia
 * 1b). Abre um diálogo curto com motivo opcional. A resposta é sempre a mesma frase neutra,
 * e quem é denunciado nunca sabe quem denunciou.
 *
 * @param oQue o alvo no rótulo: "Denunciar {oQue}", por exemplo "o post de Carla".
 * @param campos o que identifica o alvo: grupoId, id ou codigo, conforme o tipo.
 */
export function BotaoDenunciar(props: { tipo: Tipo; oQue: string; campos: Record<string, string>; comTexto?: boolean }) {
  // Na leitura do administrador não há denúncia: quem cuida das denúncias é a própria administração.
  const leitura = useSomenteLeitura();
  if (leitura) return null;
  return <BotaoDenunciarQueAge {...props} />;
}

function BotaoDenunciarQueAge({ tipo, oQue, campos, comTexto = false }: { tipo: Tipo; oQue: string; campos: Record<string, string>; comTexto?: boolean }) {
  const [estado, executar] = useActionState(denunciarItem, null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <button type="button" className={comTexto ? 'btn-denunciar com-texto' : 'btn-denunciar'} aria-label={`Denunciar ${oQue}`} title={`Denunciar ${oQue}`}
        onClick={() => dialogo.current?.showModal()}>
        <IconeBandeira />
        {comTexto && <span>Denunciar {oQue}</span>}
      </button>
      <dialog ref={dialogo} className="dialogo-denuncia" aria-labelledby={`${id}-t`}>
        {estado?.ok ? (
          <div className="pilha">
            <p id={`${id}-t`} className="sucesso" role="status">Recebemos. Obrigado por avisar.</p>
            <button type="button" className="btn btn-outline" onClick={() => dialogo.current?.close()}>Fechar</button>
          </div>
        ) : (
          <form action={executar} className="pilha">
            <h2 id={`${id}-t`} className="slab h3">Denunciar {oQue}</h2>
            <p className="cap">A equipe do site analisa. Ninguém fica sabendo quem denunciou.</p>
            <input type="hidden" name="tipo" value={tipo} />
            {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label">O que há de errado? (opcional)</legend>
              {MOTIVOS.map(([valor, texto]) => (
                <label key={valor} className="opcao">
                  <input type="radio" name="categoria" value={valor} /> {texto}
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label className="label" htmlFor={`${id}-m`}>Quer contar mais? (opcional)</label>
              <textarea id={`${id}-m`} name="motivo" className="input" maxLength={400} rows={3} />
            </div>
            <p aria-live="polite" className="erro">{estado && 'erro' in estado ? estado.erro : ''}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <BotaoEnviar className="btn btn-red" enviando="Enviando">Enviar denúncia</BotaoEnviar>
              <button type="button" className="btn btn-outline" onClick={() => dialogo.current?.close()}>Cancelar</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
