import type { Metadata } from 'next';
import Link from '@/components/link';
import { Cabecalho } from '@/components/cabecalho';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';
import { Rodape } from '@/components/rodape';
import { CampoCodigo } from '@/components/campo-codigo';
import { lerSessao } from '@/lib/acesso';
import { rota } from '@/lib/rotas';
import { hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { IconeCadeado, IconeMensagem } from '@/components/icones';
import { IconeEnvelope, IconeLista, IconeMural, IconePresente } from '@/components/icones-de-navegacao';

/** "Feito para o Natal": uma linha por recurso, com ícone, título e uma frase. */
const RECURSOS = [
  { icone: <IconeEnvelope />, titulo: 'Convite pelo WhatsApp.', frase: 'Um link só. A pessoa entra com Google, Facebook ou Microsoft e já cai no grupo.' },
  { icone: <IconeLista />, titulo: 'Lista de desejos.', frase: 'Cada um escreve o que quer ganhar, com tamanho e cor.' },
  { icone: <IconePresente />, titulo: 'Sorteio justo.', frase: 'Ninguém tira o próprio nome, e casais podem ficar de fora um do outro.' },
  { icone: <IconeMensagem />, titulo: 'Mensagens anônimas.', frase: 'Pergunte o tamanho do sapato para quem você tirou sem se entregar.' },
  { icone: <IconeMural />, titulo: 'Mural do grupo.', frase: 'Combinar o lugar, a hora e quem leva a sobremesa.' },
  { icone: <IconeCadeado />, titulo: 'Grupo fechado.', frase: 'Ninguém acha o seu grupo procurando. Só entra quem tem o link ou o código.' },
];

export const metadata: Metadata = {
  title: { absolute: 'Amigos de Sorte · Amigo secreto e amigo oculto de fim de ano' },
  robots: { index: true, follow: true },
  alternates: { canonical: '/' },
};

/** As portinhas do topo seguem o calendário de verdade: a de hoje fica vermelha. */
function Calendario() {
  const hoje = Number(hojeEmSaoPaulo().slice(8, 10));
  const mes = hojeEmSaoPaulo().slice(5, 7);
  const base = mes === '12' && hoje <= 20 ? Math.max(1, hoje - 3) : 8;
  const dias = Array.from({ length: 10 }, (_, i) => base + i);
  const ehHoje = (d: number) => mes === '12' && d === hoje;
  const porta = (d: number) => (
    <div key={d} className={`door ${ehHoje(d) ? 'today' : mes === '12' && d < hoje ? 'done' : ''}`}>
      {d}
    </div>
  );
  return (
    <div aria-hidden="true">
      <div className="cal">
        {dias.slice(0, 6).map(porta)}
        <div className="door big">
          <span>Troca de presentes</span>
          <b>24</b>
        </div>
        {dias.slice(6).map(porta)}
      </div>
    </div>
  );
}

export default async function PaginaInicial() {
  const sessao = await lerSessao();
  const logado = await dadosDoCabecalho(sessao);
  return (
    <div className="tela-inicio">
      <Cabecalho logado={logado} />
      <main id="conteudo">
        <section className="wrap hero">
          <div>
            <h1 className="slab h1">Amigo secreto sem papelzinho e sem confusão</h1>
            <p className="lead">Monte o amigo secreto, convide sua turma pelo link e divirtam-se!</p>
            <Link className="btn btn-gold" href={logado ? rota.criarGrupo() : rota.entrar()}>
              Criar um grupo
            </Link>
            <CampoCodigo rotulo="Código do convite" />
          </div>
          <Calendario />
        </section>

        <section className="sheet">
          <div className="wrap inner">
            <div>
              <h2 className="slab h2">Feito para o Natal</h2>
              <p className="texto">Grupos de 3 a 200 pessoas: a família, o escritório, a turma do futebol. Tudo de graça, sem anúncio.</p>
            </div>
            <ul className="feats lista-recursos">
              {RECURSOS.map(({ icone, titulo, frase }) => (
                <li key={titulo}>
                  <span className="recurso-icone" aria-hidden="true">{icone}</span>
                  <span><b>{titulo}</b> {frase}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="wrap">
            <Rodape />
          </div>
        </section>
      </main>
    </div>
  );
}
