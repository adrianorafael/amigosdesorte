'use client';
import { useActionState, useState } from 'react';
import { BotaoEnviar } from './botao-enviar';
import { BotaoInativo, useSomenteLeitura } from './somente-leitura';

type Estado = { ok?: boolean; erro?: string; dados?: unknown } | null;

/**
 * Um botão que dispara uma Server Action, com confirmação opcional que nomeia
 * o que se perde, e o erro anunciado logo abaixo. Na leitura do administrador, só o botão
 * desabilitado, sem formulário.
 */
export function BotaoDeAcao<E extends Estado>(props: Parametros<E>) {
  const leitura = useSomenteLeitura();
  if (leitura) return <div><BotaoInativo className={props.className ?? 'btn btn-green'}>{props.icone}{props.rotulo}</BotaoInativo></div>;
  return <BotaoQueAge {...props} />;
}

type Parametros<E extends Estado> = {
  acao: (estado: E | null, dados: FormData) => Promise<E>;
  campos: Record<string, string>;
  rotulo: string;
  enviando: string;
  className?: string;
  confirmar?: { texto: React.ReactNode; botao: string; className?: string };
  sucesso?: React.ReactNode;
  digitarParaConfirmar?: { rotulo: string; esperado: string };
  /** Ícone decorativo antes do rótulo, para ação secundária com texto (classe btn-com-icone). */
  icone?: React.ReactNode;
  /** Campos a mais dentro da confirmação, enviados com o formulário (por exemplo, uma caixa de marcar). */
  extra?: React.ReactNode;
};

function BotaoQueAge<E extends Estado>({
  acao,
  campos,
  rotulo,
  enviando,
  className = 'btn btn-green',
  confirmar,
  sucesso,
  digitarParaConfirmar,
  icone,
  extra,
}: Parametros<E>) {
  const [estado, executar] = useActionState<E | null, FormData>(acao, null);
  const [aberto, setAberto] = useState(false);
  const [digitado, setDigitado] = useState('');
  const ocultos = Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  const mensagem = (
    <div aria-live="polite" role="status">
      {estado?.erro ? <p className="alerta" style={{ marginTop: 10 }}>{estado.erro}</p> : null}
      {estado?.ok && sucesso ? <div className="sucesso" style={{ marginTop: 10 }}>{sucesso}</div> : null}
    </div>
  );
  if (confirmar && !aberto) {
    return (
      <div>
        <button type="button" className={className} onClick={() => setAberto(true)}>{icone}{rotulo}</button>
        {mensagem}
      </div>
    );
  }
  return (
    <form action={executar} onSubmit={() => setAberto(false)}>
      {ocultos}
      {confirmar && (
        <div className="cartao pilha" style={{ marginBottom: 12 }}>
          <div>{confirmar.texto}</div>
          {extra}
          {digitarParaConfirmar && (
            <div className="field">
              <label className="label" htmlFor={`confirmar-${rotulo}`}>{digitarParaConfirmar.rotulo}</label>
              <input id={`confirmar-${rotulo}`} name="confirmacao" className="input" autoComplete="off" value={digitado} onChange={(e) => setDigitado(e.target.value)} />
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {(!digitarParaConfirmar || digitado.trim() === digitarParaConfirmar.esperado) ? (
              <BotaoEnviar className={confirmar.className ?? 'btn btn-red'} enviando={enviando}>{confirmar.botao}</BotaoEnviar>
            ) : (
              <button type="button" className={confirmar.className ?? 'btn btn-red'} disabled aria-disabled>{confirmar.botao}</button>
            )}
            <button type="button" className="btn btn-outline" onClick={() => setAberto(false)}>Voltar</button>
          </div>
        </div>
      )}
      {!confirmar && <BotaoEnviar className={className} enviando={enviando}>{icone}{rotulo}</BotaoEnviar>}
      {mensagem}
    </form>
  );
}
