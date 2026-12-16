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
  useEffect(() => {
    if (estado?.ok && novo) ref.current?.reset();
  }, [estado, novo]);
  const pre = `d${desejo?.id ?? 'novo'}`;
  return (
    <form ref={ref} action={acao} className="pilha" noValidate>
      <input type="hidden" name="grupoId" value={grupoId} />
      {desejo?.id ? <input type="hidden" name="id" value={desejo.id} /> : null}
      <MensagemDoFormulario estado={estado} sucesso={novo ? 'Desejo adicionado.' : 'Desejo salvo.'} />
      <Campo id={`${pre}-titulo`} rotulo="O que você quer ganhar" erro={erros.titulo}>
        {(p) => <input {...p} name="titulo" className="input" maxLength={80} defaultValue={desejo?.titulo} required />}
      </Campo>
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
      <BotaoEnviar className="btn btn-green" enviando="Salvando">{rotulo}</BotaoEnviar>
    </form>
  );
}
