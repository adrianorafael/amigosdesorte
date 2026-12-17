import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from '@/components/link';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { gruposQueOrganizo } from '@/lib/dados/conta';
import { diaPorExtenso } from '@/lib/dados/medidas';
import { FormExcluirConta } from '@/components/form-excluir-conta';
import { BotaoEnviar } from '@/components/botao-enviar';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Conta suspensa', robots: { index: false, follow: false } };

/**
 * Spec 0003, RF-204 e RN-208: página neutra de quem está suspenso ou banido. Nunca mostra o
 * motivo interno, a denúncia nem quem denunciou (RN-213). Daqui só se sai: pedir revisão
 * pelo Fale conosco, baixar os dados, excluir a conta e sair.
 */
export default async function ContaSuspensa() {
  const sessao = await exigirSessao({ cadastro: false, suspensa: true });
  const perfil = await lerPerfil(sessao.usuarioId);
  const medida = perfil.medida;
  if (!medida || medida.tipo === 'restricao') redirect(rota.grupos());
  const organizo = await gruposQueOrganizo(sessao.usuarioId);
  const frase = medida.tipo === 'banimento'
    ? 'Sua conta foi encerrada por descumprir os Termos de uso. Se acha que foi engano, peça uma revisão nos próximos 30 dias.'
    : medida.ate
      ? `Sua conta está suspensa até ${diaPorExtenso(medida.ate)}. Enquanto isso, você não entra nos seus grupos. Seus grupos e quem você tirou continuam guardados.`
      : 'Sua conta está suspensa por descumprir os Termos de uso. Se acha que foi engano, peça uma revisão.';
  return (
    <main id="conteudo" className="wrap miolo secoes" style={{ paddingTop: 60, paddingBottom: 60 }}>
      <section>
        <h1 className="slab h2">{medida.tipo === 'banimento' ? 'Conta encerrada' : 'Conta suspensa'}</h1>
        <p className="lead" style={{ margin: '14px 0 24px' }}>{frase}</p>
        <Link className="btn btn-gold auto" href={rota.faleConosco()}>Pedir revisão</Link>
      </section>
      <section aria-labelledby="t-baixar">
        <h2 className="slab h3" id="t-baixar">Seus dados</h2>
        <p>Você pode baixar uma cópia dos seus dados a qualquer momento.</p>
        <a className="btn btn-outline" href={rota.exportarDados()} download>Baixar meus dados</a>
      </section>
      <section aria-labelledby="t-excluir">
        <h2 className="slab h3" id="t-excluir">Excluir minha conta</h2>
        <p>Apaga o seu cadastro e tira você dos grupos. Nos grupos já sorteados, o sorteio é desfeito e a turma é avisada.</p>
        <FormExcluirConta grupos={organizo} />
      </section>
      <section>
        <form action={sair}>
          <BotaoEnviar className="btn btn-outline" enviando="Saindo">Sair</BotaoEnviar>
        </form>
      </section>
    </main>
  );
}
