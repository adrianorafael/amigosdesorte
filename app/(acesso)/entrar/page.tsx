import type { Metadata } from 'next';
import Link from '@/components/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { BotoesDeLogin } from '@/components/botoes-de-login';
import { AvisoNavegadorEmbutido } from '@/components/navegador-embutido';
import { CapaPorta } from '@/components/porta';
import { IconeCadeado } from '@/components/icones';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { buscarGrupoPorCodigo } from '@/lib/dados/convites';
import { lerSessao } from '@/lib/acesso';
import { ehNavegadorEmbutido } from '@/lib/navegador';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Entrar ou criar conta' };

export default async function Entrar() {
  if (await lerSessao()) redirect(rota.grupos());
  const codigo = await lerCodigoPendente();
  const grupo = codigo ? await buscarGrupoPorCodigo(codigo) : null;
  const embutido = ehNavegadorEmbutido((await headers()).get('user-agent'));
  return (
    <div className="tela-entrar">
      <header className="wrap topbar">
        <Link className="logo" href={rota.inicio()}>Amigos de Sorte</Link>
        <Link className="cap voltar" transitionTypes={['nav-back']} href={codigo ? rota.convite(codigo) : rota.inicio()}><span aria-hidden="true">‹</span>&nbsp;Voltar</Link>
      </header>
      <main id="conteudo" className="wrap split">
        <section>
          {grupo && codigo && (
            <div className="top">
              <CapaPorta arte={grupo.capaArte} fotoUrl={grupo.temFoto ? rota.capaDoConvite(codigo) : null} />
              <p className="cap">
                Você foi chamado para<b>{grupo.nome}</b>
                {grupo.totalMembros === 1 ? '1 pessoa já entrou' : `${grupo.totalMembros} pessoas já entraram`}
              </p>
            </div>
          )}
          <h1 className="slab h1">{grupo ? 'Seu grupo está te esperando' : 'Que bom te ver por aqui'}</h1>
          <p className="lead">
            Entre com uma conta que você já tem.
            {grupo ? ' Assim que terminar, você já está no grupo, sem precisar clicar no convite de novo.' : ''}
          </p>
        </section>
        <section className="sheet">
          <h2 className="slab h3" style={{ marginBottom: 18 }}>Entrar ou criar conta</h2>
          {embutido ? <AvisoNavegadorEmbutido /> : <BotoesDeLogin />}
          <div className="rows">
            <div><IconeCadeado />Site seguro e dados essenciais.</div>
            <div>Não publicamos nada nas suas redes.</div>
          </div>
          <p className="legal">
            Ao continuar, você aceita os <Link className="link" href={rota.termos()}>Termos</Link> e a{' '}
            <Link className="link" href={rota.privacidade()}>Política de privacidade</Link>.
          </p>
        </section>
      </main>
    </div>
  );
}
