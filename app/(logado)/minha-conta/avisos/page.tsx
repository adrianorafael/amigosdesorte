import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao } from '@/lib/acesso';
import { lerMinhasEscolhas } from '@/lib/dados/preferencias-avisos';
import { escolhaDoTipo, LINHAS_DE_AVISO } from '@/lib/preferencias-de-avisos';
import { CaixasDosAvisos } from '@/components/caixas-dos-avisos';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'O que avisar' };

/** Spec 0006, RF-272: "O que avisar", com as caixas "No site" e "No navegador" de cada linha. */
export default async function OQueAvisar() {
  const sessao = await exigirSessao();
  const escolhas = await lerMinhasEscolhas(sessao.usuarioId);
  const linhas = LINHAS_DE_AVISO.map((l) => ({ chave: l.chave, rotulo: l.rotulo, ...escolhaDoTipo(l.tipos[0]!, escolhas) }));
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.minhaConta()} aria-label="Voltar para Minha conta"><span aria-hidden="true">‹</span>&nbsp;Minha conta</Link>
        <h1 className="slab h2">O que avisar</h1>
        <p className="cap" style={{ marginTop: 8 }}>Vale para todos os seus grupos. Cada caixa salva assim que você toca.</p>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          <p><b>No site</b> é o aviso no sino. <b>No navegador</b> é a notificação no celular ou no computador, para quem ligou os avisos no aparelho.</p>
          <CaixasDosAvisos linhas={linhas} />
          <p className="hint" style={{ marginTop: 16 }}>
            Sempre avisamos quando tiram você de um grupo, quando um grupo é excluído ou recomeça, quando você passa a organizar um grupo, quando algo muda na sua conta e quando respondemos o seu atendimento.
          </p>
          <p style={{ marginTop: 16 }}><Link className="link" href={rota.avisos()}>Ver os seus avisos</Link></p>
        </div>
      </div>
    </>
  );
}
