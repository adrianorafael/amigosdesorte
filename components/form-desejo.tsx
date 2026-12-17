'use client';
import { useActionState, useEffect, useRef } from 'react';
import { salvarDesejo } from '@/actions/conteudo';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

export type DesejoEditavel = { id?: number; titulo: string; observacao: string; preco: string; link: string };

/**
 * O mesmo formulário para incluir e para editar um desejo. Quem o abre (a folha da lista)
 * recebe `aoSalvar` quando a ação confirma e decide o que fazer: fechar, avisar, devolver o foco.
 */
export function FormDesejo({
  grupoId,
  desejo,
  aoSalvar,
  aoCancelar,
}: {
  grupoId: string;
  desejo?: DesejoEditavel;
  aoSalvar?: () => void;
  aoCancelar?: () => void;
}) {
  const [estado, acao] = useActionState(salvarDesejo, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const novo = !desejo?.id;
  const ultimo = useRef(estado);
  useEffect(() => {
    if (estado === ultimo.current) return;
    ultimo.current = estado;
    if (estado?.ok) aoSalvar?.();
  }, [estado, aoSalvar]);
  const pre = `d${desejo?.id ?? 'novo'}`;
  return (
    <form action={acao} className="pilha ld-form" noValidate>
      <input type="hidden" name="grupoId" value={grupoId} />
      {desejo?.id ? <input type="hidden" name="id" value={desejo.id} /> : null}
      <MensagemDoFormulario estado={estado && !estado.ok ? estado : null} />
      <Campo id={`${pre}-titulo`} rotulo="O que você quer ganhar" dica={novo ? 'Por exemplo: caneca térmica, meia de lã, um livro.' : undefined} erro={erros.titulo}>
        {(p) => <input {...p} name="titulo" className="input" maxLength={80} defaultValue={desejo?.titulo} required autoFocus autoComplete="off" />}
      </Campo>
      <Campo id={`${pre}-obs`} rotulo="Detalhes" dica="Opcional. Tamanho, cor, modelo." erro={erros.observacao}>
        {(p) => <input {...p} name="observacao" className="input" maxLength={200} defaultValue={desejo?.observacao} autoComplete="off" />}
      </Campo>
      <Campo id={`${pre}-preco`} rotulo="Preço aproximado" dica="Opcional. Em reais, como 59,90." erro={erros.preco}>
        {(p) => <input {...p} name="preco" className="input" inputMode="decimal" maxLength={12} defaultValue={desejo?.preco} autoComplete="off" />}
      </Campo>
      <Campo id={`${pre}-link`} rotulo="Link da loja (https)" dica="Opcional. Começa com https://" erro={erros.link}>
        {(p) => <input {...p} name="link" type="url" className="input" maxLength={500} defaultValue={desejo?.link} autoComplete="off" />}
      </Campo>
      <div className="ld-botoes">
        <button type="button" className="btn btn-outline" onClick={aoCancelar}>Cancelar</button>
        <BotaoEnviar className="btn btn-green" enviando="Salvando">Salvar</BotaoEnviar>
      </div>
    </form>
  );
}
