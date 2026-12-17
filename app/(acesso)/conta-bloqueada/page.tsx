import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from '@/components/link';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { diaPorExtenso } from '@/lib/dados/medidas';
import { BotaoEnviar } from '@/components/botao-enviar';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Conta bloqueada', robots: { index: false, follow: false } };

/**
 * Spec 0003, seção 15: a única página de quem está bloqueado (`sancoes.tipo = 'suspensao'`)
 * ou acabou de ser banido. Explica, leva ao Fale conosco e deixa sair. Nunca mostra o motivo
 * interno, a denúncia nem quem denunciou (RN-213).
 */
export default async function ContaBloqueada() {
  const sessao = await exigirSessao({ cadastro: false, suspensa: true });
  const perfil = await lerPerfil(sessao.usuarioId);
  const medida = perfil.medida;
  if (!medida || medida.tipo === 'restricao') redirect(rota.grupos());
  const banida = medida.tipo === 'banimento';
  const frase = banida
    ? 'Sua conta foi encerrada por descumprir os Termos de uso.'
    : medida.ate
      ? `Sua conta está bloqueada até ${diaPorExtenso(medida.ate)}. Enquanto isso, você não acessa o site. Seus grupos e quem você tirou continuam guardados.`
      : 'Sua conta está bloqueada por descumprir os Termos de uso. Enquanto isso, você não acessa o site. Seus grupos e quem você tirou continuam guardados.';
  return (
    <main id="conteudo" className="wrap miolo secoes" style={{ paddingTop: 60, paddingBottom: 60 }}>
      <section>
        <h1 className="slab h2">{banida ? 'Conta encerrada' : 'Conta bloqueada'}</h1>
        <p className="lead" style={{ margin: '14px 0 24px' }}>{frase}</p>
        <p style={{ marginBottom: 24 }}>Se acha que foi engano, ou quer pedir seus dados ou a exclusão da conta, fale com a gente.</p>
        <Link className="btn btn-gold auto" href={rota.faleConosco()}>Fale conosco</Link>
      </section>
      <section>
        <form action={sair}>
          <BotaoEnviar className="btn btn-outline" enviando="Saindo">Sair</BotaoEnviar>
        </form>
      </section>
    </main>
  );
}
