'use client';
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { DialogoDeConfirmacao, type Confirmacao, type Resultado } from './menu-de-opcoes';
import { BotaoInativo, useSomenteLeitura } from './somente-leitura';

/**
 * Botão só com ícone (44px) que dispara uma Server Action. O nome acessível e a dica do
 * mouse vêm de `rotulo`. Com `confirmar`, abre antes um diálogo modal que nomeia o que se
 * perde; sem ele, envia direto. O erro, quando há, aparece logo abaixo. Na leitura do
 * administrador, o ícone fica desabilitado e sem formulário.
 */
export function BotaoDeIcone(props: Parametros) {
  const leitura = useSomenteLeitura();
  if (leitura) {
    return <span className="acao-icone"><BotaoInativo className={`botao-icone${props.perigo ? ' perigo' : ''}`} rotulo={props.rotulo}>{props.icone}</BotaoInativo></span>;
  }
  return <BotaoDeIconeQueAge {...props} />;
}

type Parametros = {
  rotulo: string;
  icone: React.ReactNode;
  acao: Confirmacao['acao'];
  campos: Record<string, string>;
  confirmar?: Omit<Confirmacao, 'acao' | 'campos'>;
  perigo?: boolean;
};

function BotaoDeIconeQueAge({
  rotulo,
  icone,
  acao,
  campos,
  confirmar,
  perigo = false,
}: Parametros) {
  const classe = `botao-icone${perigo ? ' perigo' : ''}`;
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  if (confirmar) {
    return (
      <span className="acao-icone">
        <button ref={botao} type="button" className={classe} aria-label={rotulo} title={rotulo} aria-haspopup="dialog" onClick={() => setAberto(true)}>
          {icone}
        </button>
        {aberto && (
          <DialogoDeConfirmacao confirmar={{ ...confirmar, acao, campos }} aoFechar={() => { setAberto(false); botao.current?.focus(); }} />
        )}
      </span>
    );
  }
  return <EnvioDireto rotulo={rotulo} icone={icone} acao={acao} campos={campos} classe={classe} />;
}

function EnvioDireto({ rotulo, icone, acao, campos, classe }: { rotulo: string; icone: React.ReactNode; acao: Confirmacao['acao']; campos: Record<string, string>; classe: string }) {
  const [estado, executar] = useActionState<Resultado, FormData>(acao, null);
  return (
    <form action={executar} className="acao-icone">
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Enviar rotulo={rotulo} classe={classe}>{icone}</Enviar>
      <span role="status" aria-live="polite" className="acao-icone-erro">{estado?.erro ?? ''}</span>
    </form>
  );
}

function Enviar({ rotulo, classe, children }: { rotulo: string; classe: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={classe} aria-label={rotulo} title={rotulo} disabled={pending} aria-busy={pending}>
      {children}
    </button>
  );
}
