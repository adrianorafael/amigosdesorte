'use client';
import { useActionState, useState } from 'react';
import { responderConviteKids } from '@/actions/kids-cuidado';
import { TEXTO_ACEITE_KIDS } from '@/lib/servicos/kids';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

/**
 * RN-54: o convite para dividir o cuidado, respondido no próprio aviso (ou no início do
 * Amigos Kids). Aceitar pede a mesma caixa de aceite do cadastro, desmarcada; recusar não pede.
 */
export function ConviteParaCuidar({ grupoId, criancaId, nome }: { grupoId: string; criancaId: string; nome: string }) {
  const [estado, acao] = useActionState(responderConviteKids, null);
  const [aceite, setAceite] = useState(false);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const idCaixa = `aceite-${criancaId}`;
  if (estado?.ok) return <p className="sucesso" role="status">Convite recusado. Quem convidou foi avisado.</p>;
  return (
    <form action={acao} className="pilha convite-cuidar" noValidate>
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="criancaId" value={criancaId} />
      <label className="caixa check-row">
        <input type="checkbox" id={idCaixa} name="aceite" value="sim" checked={aceite} onChange={(e) => setAceite(e.target.checked)}
          aria-describedby={erros.aceite ? `${idCaixa}-erro` : undefined} aria-invalid={erros.aceite ? true : undefined} />
        <span>
          <b>Também sou responsável por {nome}.</b> {TEXTO_ACEITE_KIDS}
        </span>
      </label>
      {erros.aceite && <p className="erro" id={`${idCaixa}-erro`}>{erros.aceite}</p>}
      <MensagemDoFormulario estado={estado && !estado.ok ? estado : null} />
      <div className="ld-botoes">
        <BotaoEnviar className="btn btn-outline" enviando="Enviando" name="resposta" value="recusar">Recusar o convite</BotaoEnviar>
        <BotaoEnviar className="btn btn-green" enviando="Enviando" name="resposta" value="aceitar">Aceitar o convite</BotaoEnviar>
      </div>
    </form>
  );
}
