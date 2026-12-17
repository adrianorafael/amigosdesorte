'use client';
import { useActionState, useState } from 'react';
import { cadastrarCrianca, editarCrianca } from '@/actions/kids';
import { TEXTO_ACEITE_KIDS, type UnidadeIdade } from '@/lib/servicos/kids';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

export type ValoresCrianca = { nome: string; idadeValor: string; idadeUnidade: UnidadeIdade };

/**
 * Ficha da criança no Amigos Kids (RN-51, RN-52): como ela é chamada e a idade. No cadastro,
 * a caixa do aceite vem desmarcada e é obrigatória. Os valores ficam no estado, para não
 * se perderem quando o servidor devolve um erro.
 */
export function FormCrianca({
  modo,
  grupoId,
  criancaId,
  valores,
}: {
  modo: 'cadastrar' | 'editar';
  grupoId: string;
  criancaId?: string;
  valores: ValoresCrianca;
}) {
  const [estado, acao] = useActionState(modo === 'cadastrar' ? cadastrarCrianca : editarCrianca, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const [nome, setNome] = useState(valores.nome);
  const [idade, setIdade] = useState(valores.idadeValor);
  const [unidade, setUnidade] = useState<UnidadeIdade>(valores.idadeUnidade);
  const [aceite, setAceite] = useState(false);
  const nomeCurto = nome.trim() || valores.nome;

  return (
    <form action={acao} noValidate className="pilha form-crianca">
      <input type="hidden" name="grupoId" value={grupoId} />
      {criancaId && <input type="hidden" name="criancaId" value={criancaId} />}
      <Campo id="nome" rotulo="Como a criança é chamada" dica="Só o primeiro nome ou o apelido. Sem sobrenome." erro={erros.nome}>
        {(p) => (
          <input {...p} name="nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)}
            autoComplete="off" maxLength={24} required />
        )}
      </Campo>
      <fieldset className="field idade-crianca" aria-describedby={`idade-dica${erros.idadeValor ? ' idadeValor-erro' : ''}`}>
        <legend className="label">Idade</legend>
        <div className="linha-idade">
          <label className="sr-only" htmlFor="idadeValor">Idade, em número</label>
          <input id="idadeValor" name="idadeValor" className="input" inputMode="numeric" pattern="[0-9]*" value={idade}
            onChange={(e) => setIdade(e.target.value.replace(/\D/g, '').slice(0, 2))}
            aria-invalid={erros.idadeValor ? true : undefined} required />
          <label className="caixa">
            <input type="radio" name="idadeUnidade" value="anos" checked={unidade === 'anos'} onChange={() => setUnidade('anos')} />
            <span>anos</span>
          </label>
          <label className="caixa">
            <input type="radio" name="idadeUnidade" value="meses" checked={unidade === 'meses'} onChange={() => setUnidade('meses')} />
            <span>meses</span>
          </label>
        </div>
        <span className="hint" id="idade-dica">Para bebê, use meses. O Amigos Kids vai até 12 anos.</span>
        {erros.idadeValor && <span className="erro" id="idadeValor-erro">{erros.idadeValor}</span>}
      </fieldset>
      {modo === 'cadastrar' && (
        <>
          <label className="caixa check-row">
            <input type="checkbox" name="aceite" value="sim" checked={aceite} onChange={(e) => setAceite(e.target.checked)}
              aria-describedby={erros.aceite ? 'aceite-erro' : undefined} aria-invalid={erros.aceite ? true : undefined} />
            <span>{TEXTO_ACEITE_KIDS}</span>
          </label>
          {erros.aceite && <p className="erro" id="aceite-erro">{erros.aceite}</p>}
        </>
      )}
      <MensagemDoFormulario estado={estado} sucesso={modo === 'editar' ? 'Dados salvos.' : undefined} />
      <BotaoEnviar className="btn btn-green" enviando={modo === 'cadastrar' ? 'Cadastrando' : 'Salvando'}>
        {modo === 'cadastrar' ? 'Cadastrar criança' : `Salvar dados de ${nomeCurto}`}
      </BotaoEnviar>
    </form>
  );
}
