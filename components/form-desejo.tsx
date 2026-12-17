'use client';
import { useActionState, useEffect, useRef } from 'react';
import { salvarDesejo } from '@/actions/conteudo';
import type { Resultado } from '@/lib/resultado';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { completarLink, formatarReaisDigitados } from '@/lib/mascaras';

export type AcaoDeDesejo = (estado: Resultado | null, dados: FormData) => Promise<Resultado>;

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
  salvar = salvarDesejo,
  campos = {},
  rotuloTitulo = 'O que você quer ganhar',
}: {
  grupoId: string;
  desejo?: DesejoEditavel;
  aoSalvar?: () => void;
  aoCancelar?: () => void;
  /** A ação que grava. Padrão: a lista da própria pessoa; o Amigos Kids passa a da criança. */
  salvar?: AcaoDeDesejo;
  /** Campos ocultos a mais (no Amigos Kids, o id da criança). */
  campos?: Record<string, string>;
  rotuloTitulo?: string;
}) {
  const [estado, acao] = useActionState(salvar, null);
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
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {desejo?.id ? <input type="hidden" name="id" value={desejo.id} /> : null}
      <MensagemDoFormulario estado={estado && !estado.ok ? estado : null} />
      <Campo id={`${pre}-titulo`} rotulo={rotuloTitulo} erro={erros.titulo}>
        {(p) => <input {...p} name="titulo" className="input" maxLength={80} defaultValue={desejo?.titulo} required autoFocus autoComplete="off"
          placeholder={novo ? 'Caneca térmica, meia de lã, um livro' : undefined} />}
      </Campo>
      <Campo id={`${pre}-obs`} rotulo="Detalhes" opcional erro={erros.observacao}>
        {(p) => <input {...p} name="observacao" className="input" maxLength={200} defaultValue={desejo?.observacao} autoComplete="off" placeholder="Tamanho, cor, modelo" />}
      </Campo>
      <Campo id={`${pre}-preco`} rotulo="Preço aproximado" opcional erro={erros.preco}>
        {(p) => (
          <span className="campo-reais">
            <span className="prefixo" aria-hidden="true">R$</span>
            <input {...p} name="preco" className="input" inputMode="decimal" maxLength={12} defaultValue={desejo?.preco} autoComplete="off"
              onBlur={(e) => { e.currentTarget.value = formatarReaisDigitados(e.currentTarget.value); }} />
          </span>
        )}
      </Campo>
      <Campo id={`${pre}-link`} rotulo="Link da loja" opcional dica="Cole o endereço da página do produto." erro={erros.link}>
        {(p) => <input {...p} name="link" type="url" inputMode="url" className="input" maxLength={500} defaultValue={desejo?.link} autoComplete="off"
          onBlur={(e) => { e.currentTarget.value = completarLink(e.currentTarget.value); }} />}
      </Campo>
      <div className="ld-botoes">
        <button type="button" className="btn btn-outline" onClick={aoCancelar}>Cancelar</button>
        <BotaoEnviar className="btn btn-gold" enviando="Salvando">Salvar</BotaoEnviar>
      </div>
    </form>
  );
}
