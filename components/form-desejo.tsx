'use client';
import { useActionState, useEffect, useRef } from 'react';
import { salvarDesejo } from '@/actions/conteudo';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

export type DesejoEditavel = { id?: number; titulo: string; observacao: string; preco: string; link: string };

export function FormDesejo({ grupoId, desejo, rotulo }: { grupoId: string; desejo?: DesejoEditavel; rotulo: string }) {
  const [estado, acao] = useActionState(salvarDesejo, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const ref = useRef<HTMLFormElement>(null);
  const novo = !desejo?.id;
  const titulo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (estado?.ok && novo) {
      ref.current?.reset();
      titulo.current?.focus();
    }
  }, [estado, novo]);
  const detalhesComErro = Boolean(erros.observacao || erros.preco || erros.link);
  const pre = `d${desejo?.id ?? 'novo'}`;
  return (
    <form ref={ref} action={acao} className="pilha" noValidate>
      <input type="hidden" name="grupoId" value={grupoId} />
      {desejo?.id ? <input type="hidden" name="id" value={desejo.id} /> : null}
      <MensagemDoFormulario estado={estado} sucesso={novo ? 'Desejo adicionado. Quer incluir mais um?' : 'Desejo salvo.'} />
      <Campo id={`${pre}-titulo`} rotulo="O que você quer ganhar" dica={novo ? 'Por exemplo: caneca térmica, meia de lã, um livro.' : undefined} erro={erros.titulo}>
        {(p) => <input {...p} ref={titulo} name="titulo" className="input" maxLength={80} defaultValue={desejo?.titulo} required />}
      </Campo>
      <details className="mais-detalhes" open={!novo || detalhesComErro}>
        <summary>Colocar detalhes, preço ou link (opcional)</summary>
        <div className="pilha" style={{ marginTop: 12 }}>
      <Campo id={`${pre}-obs`} rotulo="Detalhes" dica="Opcional. Tamanho, cor, modelo." erro={erros.observacao}>
        {(p) => <input {...p} name="observacao" className="input" maxLength={200} defaultValue={desejo?.observacao} />}
      </Campo>
      <div className="grade-2">
        <Campo id={`${pre}-preco`} rotulo="Preço, em reais" dica="Opcional." erro={erros.preco}>
          {(p) => <input {...p} name="preco" className="input" inputMode="decimal" maxLength={12} defaultValue={desejo?.preco} />}
        </Campo>
        <Campo id={`${pre}-link`} rotulo="Link da loja" dica="Opcional. Começa com https://" erro={erros.link}>
          {(p) => <input {...p} name="link" type="url" className="input" maxLength={500} defaultValue={desejo?.link} />}
        </Campo>
      </div>
        </div>
      </details>
      <BotaoEnviar className="btn btn-green" enviando="Salvando">{rotulo}</BotaoEnviar>
    </form>
  );
}
