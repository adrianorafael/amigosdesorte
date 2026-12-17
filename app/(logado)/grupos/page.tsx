import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao } from '@/lib/acesso';
import { listarMeusGrupos, type ItemMeusGrupos } from '@/lib/dados/grupos';
import { CampoCodigo } from '@/components/campo-codigo';
import { CapaPorta } from '@/components/porta';
import { diasEntre, hojeEmSaoPaulo, textoDias, formatarData } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Meus grupos' };

function situacao(g: ItemMeusGrupos, hoje: string): { linha: string; destaque: string; abaixo: string } {
  const pessoas = `${g.totalMembros} de ${g.limite}`;
  const dias = g.dataTroca ? diasEntre(hoje, g.dataTroca) : null;
  const contagem = dias !== null && dias >= 0 ? { destaque: dias === 0 ? 'Hoje' : textoDias(dias), abaixo: dias === 0 ? 'é a troca' : 'até a troca' } : null;
  if (g.status === 'aberto') {
    if (g.souOrganizador) return { linha: `${pessoas} · você organiza`, destaque: 'Sortear', abaixo: 'quando quiser' };
    return { linha: `${pessoas} · ${g.semLista ? `faltam ${g.semLista === 1 ? '1 lista' : `${g.semLista} listas`}` : 'todo mundo com lista'}`, ...(contagem ?? { destaque: 'Aberto', abaixo: 'esperando o sorteio' }) };
  }
  const sorteado = g.sorteadoEm ? `sorteado dia ${Number(hojeEmSaoPaulo(g.sorteadoEm).slice(8, 10))}` : 'sorteado';
  if (g.revelei === false) return { linha: `${pessoas} · ${sorteado}`, destaque: 'Abrir', abaixo: 'a sua porta' };
  return { linha: `${pessoas} · ${sorteado}`, ...(contagem ?? { destaque: 'Já tirou', abaixo: g.dataTroca ? `troca dia ${Number(g.dataTroca.slice(8, 10))}` : '' }) };
}

export default async function MeusGrupos() {
  const sessao = await exigirSessao();
  const grupos = await listarMeusGrupos(sessao.usuarioId);
  const hoje = hojeEmSaoPaulo();
  const ativos = grupos.filter((g) => g.status !== 'encerrado');
  const passados = grupos.filter((g) => g.status === 'encerrado');
  const portaFechada = ativos.find((g) => g.status === 'sorteado' && g.revelei === false);
  return (
    <div className="tela-grupos">
      <div className="wrap top2">
        <section className="head">
          <h1 className="slab h2">Seus calendários</h1>
          <p className="cap" style={{ marginBottom: 20 }}>
            {ativos.length === 0 ? 'Você ainda não está em nenhum grupo.' : ativos.length === 1 ? 'Você está em 1 grupo neste fim de ano.' : `Você está em ${ativos.length} grupos neste fim de ano.`}
          </p>
          {portaFechada && (
            <div className="open">
              <CapaPorta arte={portaFechada.capaArte} fotoUrl={portaFechada.temFoto ? rota.capaDoGrupo(portaFechada.id) : null} className="today">
                {Number(hoje.slice(8, 10))}
              </CapaPorta>
              <div>
                <span className="cap">{portaFechada.nome}</span>
                <div className="nm">Sua porta abriu</div>
                <span className="cap">O sorteio saiu. Descubra quem você tirou.</span>
              </div>
              <Link className="btn btn-gold" href={rota.minhaPorta(portaFechada.id)}>Ver quem eu tirei</Link>
            </div>
          )}
        </section>
        <section className="list">
          <h2 className="slab h3">Contando os dias</h2>
          {ativos.length ? (
            <div className="rows">
              {ativos.map((g) => {
                const s = situacao(g, hoje);
                return (
                  <Link className="g" key={g.id} href={rota.grupo(g.id)}>
                    <CapaPorta arte={g.capaArte} fotoUrl={g.temFoto ? rota.capaDoGrupo(g.id) : null} />
                    <div><span className="nm">{g.nome}</span><span className="sub">{s.linha}</span></div>
                    <span className="v"><b>{s.destaque}</b>{s.abaixo}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="cap">Crie um grupo para a família ou a turma, ou digite o código que alguém te mandou.</p>
          )}
        </section>
      </div>
      <section className="sheet">
        <div className="wrap inner">
          <div>
            <h2 className="slab h3">Tem um código?</h2>
            <p>Digite o código que quem organiza mandou. Ele tem 8 letras e números.</p>
            <CampoCodigo rotulo="Código do convite" sobreVerde={false} />
            <Link className="btn btn-gold new" href={rota.criarGrupo()}>Criar um grupo novo</Link>
          </div>
          <div>
            <h2 className="slab h3">Natais passados</h2>
            {passados.length ? (
              <div className="rows old">
                {passados.map((g) => (
                  <div className="g" key={g.id}>
                    <CapaPorta arte={g.capaArte} fotoUrl={g.temFoto ? rota.capaDoGrupo(g.id) : null} />
                    <div>
                      <Link className="nm" href={rota.grupo(g.id)}>{g.nome}</Link>
                      <span className="sub">{g.totalMembros === 1 ? '1 pessoa' : `${g.totalMembros} pessoas`}{g.tirei ? ` · você tirou ${g.tirei}` : ''}{g.dataTroca ? ` · ${formatarData(g.dataTroca)}` : ''}</span>
                    </div>
                    {g.souOrganizador && <Link className="btn btn-outline" href={rota.copiarGrupo(g.id)}>Copiar grupo</Link>}
                  </div>
                ))}
              </div>
            ) : (
              <p>Os grupos que já aconteceram aparecem aqui, com quem você tirou em cada um.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
