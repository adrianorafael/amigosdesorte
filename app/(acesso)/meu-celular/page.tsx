import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from '@/components/link';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { lerCelularDaConta } from '@/lib/dados/celulares';
import { gruposQueOrganizo } from '@/lib/dados/conta';
import { formatarCelular } from '@/lib/celular';
import { FormMeuCelular } from '@/components/celulares/form-meu-celular';
import { FormExcluirConta } from '@/components/form-excluir-conta';
import { BotaoEnviar } from '@/components/botao-enviar';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Seu celular', robots: { index: false, follow: false } };

/**
 * Spec 0004, RN-243 e RF-245: "Qual é o seu celular?" para a conta completa sem número, e a
 * troca de número para quem já tem. Antes do número, daqui só se sai, se lê os Termos e a
 * Política ou se exclui a conta.
 */
export default async function MeuCelular() {
  const sessao = await exigirSessao({ celular: false });
  const perfil = await lerPerfil(sessao.usuarioId);
  if (perfil.contaDeConvidado) redirect(rota.minhaConta());
  const atual = await lerCelularDaConta(sessao.usuarioId);
  const organizo = atual ? [] : await gruposQueOrganizo(sessao.usuarioId);
  return (
    <div className="tela-cadastro">
      <header className="wrap topbar"><span className="logo">Amigos de Sorte</span></header>
      <main id="conteudo" className="wrap split">
        <section className="intro">
          <h1 className="slab h2">{atual ? 'Trocar o celular' : 'Qual é o seu celular?'}</h1>
          <p className="lead">
            {atual
              ? <>Hoje a sua conta está com o {formatarCelular(atual)}. O número novo passa a valer na hora, e o antigo fica livre.</>
              : <>Com o celular, a gente reconhece você quando um grupo convida pelo número. Ninguém dos seus grupos vê o seu número.</>}
          </p>
        </section>
        <section className="sheet">
          <FormMeuCelular trocando={Boolean(atual)} />
          {atual ? (
            <p className="next"><Link className="link" href={rota.minhaConta()}>Voltar para Minha conta</Link></p>
          ) : (
            <div className="saidas-do-celular">
              <p className="cap">
                Leia os <Link className="link" href={rota.termos()}>Termos de uso</Link> e a{' '}
                <Link className="link" href={rota.privacidade()}>Política de privacidade</Link>.
              </p>
              <form action={sair}>
                <BotaoEnviar className="btn btn-outline" enviando="Saindo">Sair da conta</BotaoEnviar>
              </form>
              <details>
                <summary>Excluir a conta</summary>
                <p>Apaga o seu cadastro e tira você dos grupos. Nos grupos já sorteados, o sorteio é desfeito e a turma é avisada.</p>
                <FormExcluirConta grupos={organizo} />
              </details>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
