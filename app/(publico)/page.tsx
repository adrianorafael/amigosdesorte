import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecalho } from '@/components/cabecalho';
import { Rodape } from '@/components/rodape';
import { Lembrete } from '@/components/lembrete';
import { CampoCodigo } from '@/components/campo-codigo';
import { lerSessao, lerPerfil } from '@/lib/acesso';
import { contarNaoLidos } from '@/lib/dados/avisos';
import { rota } from '@/lib/rotas';
import { hojeEmSaoPaulo } from '@/lib/servicos/datas';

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
  const perfil = sessao ? await lerPerfil(sessao.usuarioId) : null;
  const logado = sessao && perfil?.apelido ? { apelido: perfil.apelido, naoLidos: await contarNaoLidos(sessao.usuarioId) } : null;
  return (
    <div className="tela-inicio">
      <Cabecalho logado={logado} />
      <main id="conteudo">
        <section className="wrap hero">
          <div>
            <h1 className="slab h1">Uma portinha por dia até a troca de presentes</h1>
            <p className="lead">
              Monte o amigo secreto (ou amigo oculto, como chamam aí), convide a turma pelo link e acompanhe a contagem.
              Quando quem organiza sortear, cada um abre a sua porta e descobre quem tirou.
            </p>
            <Link className="btn btn-gold" href={logado ? rota.criarGrupo() : rota.entrar()}>
              Criar o calendário do grupo
            </Link>
            <CampoCodigo rotulo="Recebeu um código de convite?" />
          </div>
          <Calendario />
        </section>

        <section className="sheet">
          <div className="wrap inner">
            <div>
              <h2 className="slab h2">Feito para dezembro</h2>
              <p className="texto">Grupos de 3 a 200 pessoas: a família, o escritório, a turma do futebol. Tudo de graça, sem anúncio.</p>
            </div>
            <div className="feats">
              <p><b>Convite pelo WhatsApp.</b> Um link só. A pessoa entra com Google, Facebook ou Microsoft e já cai no grupo.</p>
              <p><b>Lista de desejos.</b> Cada um escreve o que quer ganhar, com tamanho e cor.</p>
              <p><b>Sorteio justo.</b> Ninguém tira o próprio nome, e casais podem ficar de fora um do outro.</p>
              <p><b>Mensagens anônimas.</b> Pergunte o tamanho do sapato para quem você tirou sem se entregar.</p>
              <p><b>Mural do grupo.</b> Combinar o lugar, a hora e quem leva a sobremesa.</p>
              <p><b>Grupo fechado.</b> Ninguém acha o seu grupo procurando. Só entra quem tem o link ou o código.</p>
            </div>
          </div>
          <div className="wrap">
            <Lembrete>Três dias antes da troca, o site avisa a turma e te entrega o lembrete pronto para o WhatsApp.</Lembrete>
            <Rodape />
          </div>
        </section>
      </main>
    </div>
  );
}
