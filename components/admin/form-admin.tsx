'use client';
import { useActionState } from 'react';
import { BotaoEnviar } from '../botao-enviar';
import { MensagemDoFormulario } from '../mensagem-do-formulario';

type Estado = { ok?: boolean; erro?: string } | null;

/**
 * Formulário da administração: os campos chegam prontos do servidor, a ação devolve erro
 * ou sucesso, anunciados por leitor de tela.
 */
export function FormAdmin<E extends Estado>({
  acao,
  children,
  botao,
  enviando,
  sucesso,
  classeDoBotao = 'btn btn-green',
}: {
  acao: (estado: E | null, dados: FormData) => Promise<E>;
  children: React.ReactNode;
  botao: string;
  enviando: string;
  sucesso?: string;
  classeDoBotao?: string;
}) {
  const [estado, executar] = useActionState<E | null, FormData>(acao, null);
  return (
    <form action={executar} className="pilha" noValidate>
      {children}
      <MensagemDoFormulario estado={estado} sucesso={sucesso} />
      <BotaoEnviar className={classeDoBotao} enviando={enviando}>{botao}</BotaoEnviar>
    </form>
  );
}
