'use client';
import { useActionState, useState } from 'react';
import Link from '@/components/link';
import { enviarAtendimento } from '@/actions/fale-conosco';
import { ASSUNTOS, ASSUNTOS_SEM_LOGIN, PEDIDOS_LGPD, type Assunto } from '@/lib/servicos/atendimentos';
import { rota } from '@/lib/rotas';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

const DICA: Record<Assunto, React.ReactNode> = {
  conta: 'Conte o que aconteceu: o que você tentou fazer e o que apareceu na tela.',
  lgpd: null,
  denuncia: 'Para um post do mural, uma mensagem, um desejo ou um grupo específico, o caminho mais rápido é o botão com a bandeirinha ao lado dele. Aqui você pode contar o caso e, se quiser, informar o código do convite do grupo.',
  outro: 'Ideias, elogios e o que mais quiser dizer.',
};

/** Formulário do Fale conosco. Sem login, só conta e LGPD, com e-mail para a resposta. */
export function FormFaleConosco({ logado }: { logado: boolean }) {
  const [estado, acao] = useActionState(enviarAtendimento, null);
  const [assunto, setAssunto] = useState<Assunto | ''>('');
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const assuntos = (Object.keys(ASSUNTOS) as Assunto[]).filter((a) => logado || ASSUNTOS_SEM_LOGIN.includes(a));

  if (estado?.ok) {
    return (
      <div className="sucesso pilha" role="status">
        <p><strong>Atendimento nº {estado.dados.numero}</strong></p>
        <p>Recebemos. Respondemos em até 7 dias. Pedidos sobre os seus dados são respondidos em até 15 dias, como manda a LGPD.</p>
        <p>{logado ? 'A resposta chega nos seus avisos e aparece aqui embaixo.' : 'A resposta chega no e-mail que você informou.'}</p>
      </div>
    );
  }

  return (
    <form action={acao} className="pilha" noValidate>
      <MensagemDoFormulario estado={estado} />
      <fieldset className="field cartoes-opcao" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={erros.assunto ? 'assunto-erro' : undefined}>
        <legend className="label">Sobre o que você quer falar?</legend>
        {assuntos.map((a) => (
          <label key={a} className={`cartao-opcao${assunto === a ? ' on' : ''}`}>
            <input type="radio" name="assunto" value={a} checked={assunto === a} onChange={() => setAssunto(a)} required />
            <span>{ASSUNTOS[a]}</span>
          </label>
        ))}
        {erros.assunto && <span className="erro" id="assunto-erro">{erros.assunto}</span>}
        {!logado && <span className="hint">Para denunciar ou mandar sugestão, <Link className="link" href={rota.entrar()}>entre na sua conta</Link>.</span>}
      </fieldset>

      {assunto === 'lgpd' && (
        <>
          <p className="cartao">
            Dá para fazer duas coisas sozinho, na hora, em <Link className="link" href={rota.minhaConta()}>Minha conta</Link>: baixar uma cópia dos seus dados e excluir a sua conta.
            Se precisar de outra coisa, escolha abaixo.
          </p>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={erros.pedidoLgpd ? 'pedido-erro' : undefined}>
            <legend className="label">O que você quer fazer com os seus dados?</legend>
            {Object.entries(PEDIDOS_LGPD).map(([v, t]) => (
              <label key={v} className="opcao"><input type="radio" name="pedidoLgpd" value={v} /> {t}</label>
            ))}
            {erros.pedidoLgpd && <span className="erro" id="pedido-erro">{erros.pedidoLgpd}</span>}
          </fieldset>
        </>
      )}

      {assunto && DICA[assunto] && <p className="hint">{DICA[assunto]}</p>}

      <div className="field">
        <label className="label" htmlFor="fc-texto">Sua mensagem</label>
        <textarea id="fc-texto" name="texto" className="input" rows={6} minLength={10} maxLength={2000} required
          aria-invalid={erros.texto ? true : undefined} aria-describedby={erros.texto ? 'fc-texto-erro' : 'fc-texto-dica'} />
        {erros.texto ? <span className="erro" id="fc-texto-erro">{erros.texto}</span> : <span className="hint" id="fc-texto-dica">Até 2.000 caracteres.</span>}
      </div>

      {logado && assunto === 'denuncia' && (
        <div className="field">
          <label className="label" htmlFor="fc-codigo">Código do convite do grupo</label>
          <input id="fc-codigo" name="codigo" className="input" autoComplete="off" maxLength={20} aria-describedby="fc-codigo-dica" />
          <span className="hint" id="fc-codigo-dica">Opcional. O código que aparece no link do convite.</span>
        </div>
      )}

      {!logado && (
        <div className="field">
          <label className="label" htmlFor="fc-email">Seu e-mail, para a resposta</label>
          <input id="fc-email" name="email" type="email" className="input" autoComplete="email" maxLength={254} required
            aria-invalid={erros.email ? true : undefined} aria-describedby={erros.email ? 'fc-email-erro' : 'fc-email-dica'} />
          {erros.email ? <span className="erro" id="fc-email-erro">{erros.email}</span>
            : <span className="hint" id="fc-email-dica">Usado só para responder este pedido. Veja a Política de privacidade.</span>}
        </div>
      )}

      <BotaoEnviar enviando="Enviando">Enviar</BotaoEnviar>
    </form>
  );
}
