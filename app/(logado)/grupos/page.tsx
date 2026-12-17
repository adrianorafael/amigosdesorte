import type { Metadata } from 'next';
import Link from '@/components/link';
import { redirect } from 'next/navigation';
import { exigirSessao } from '@/lib/acesso';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { listarMeusGrupos, type ItemMeusGrupos } from '@/lib/dados/grupos';
import { CampoCodigo } from '@/components/campo-codigo';
import { CapaPorta } from '@/components/porta';
import { IconeCopiar, IconeMais, IconeSeta } from '@/components/icones';
import { diasEntre, hojeEmSaoPaulo, textoDias, formatarData } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Meus grupos' };

type Selo = { texto: string; tom: 'alerta' | 'ok' | 'neutro' };

/** Linha de apoio (pessoas, papel, contagem) e o selo de estado de cada grupo da lista. */
function situacao(g: ItemMeusGrupos, hoje: string): { linha: string; selo: Selo } {
  const pessoas = `${g.totalMembros} de ${g.limite}`;
  // Spec 0003, seção 16: o aviso da administração vem antes de tudo.
  if (g.situacao === 'bloqueado') return { linha: 'Bloqueado pela administração. Toque para saber mais.', selo: { texto: 'Bloqueado', tom: 'alerta' } };
  if (g.situacao === 'suspenso') return { linha: `${pessoas} · só leitura por enquanto`, selo: { texto: 'Suspenso', tom: 'alerta' } };
  const dias = g.dataTroca ? diasEntre(hoje, g.dataTroca) : null;
  const troca = dias !== null && dias >= 0 ? (dias === 0 ? ' · troca hoje' : ` · troca em ${textoDias(dias)}`) : '';
  if (g.status === 'aberto') {
    if (g.souOrganizador) return { linha: `${pessoas}${troca}`, selo: { texto: 'Falta sortear', tom: 'alerta' } };
    const listas = g.semLista ? `faltam ${g.semLista === 1 ? '1 lista' : `${g.semLista} listas`}` : 'todo mundo com lista';
    return { linha: `${pessoas} · ${listas}${troca}`, selo: { texto: 'Esperando o sorteio', tom: 'neutro' } };
  }
  const sorteado = g.sorteadoEm ? `sorteado dia ${Number(hojeEmSaoPaulo(g.sorteadoEm).slice(8, 10))}` : 'sorteado';
  if (g.revelei === false) return { linha: `${pessoas} · ${sorteado}${troca}`, selo: { texto: 'Falta ver quem tirou', tom: 'alerta' } };
  return { linha: `${pessoas} · ${sorteado}${troca}`, selo: { texto: 'Sorteio feito', tom: 'ok' } };
}

export default async function MeusGrupos() {
  const sessao = await exigirSessao();
  // Quem chegou aqui vindo de um convite (cadastro, celular, Google) entra no grupo sem
  // precisar tocar em "Entrar no grupo". /entrar-no-grupo apaga o convite guardado.
  if (await lerCodigoPendente()) redirect(rota.entrarNoGrupo());
  const grupos = await listarMeusGrupos(sessao.usuarioId);
  const hoje = hojeEmSaoPaulo();
  const ativos = grupos.filter((g) => g.status !== 'encerrado');
  const passados = grupos.filter((g) => g.status === 'encerrado');
  const portaFechada = ativos.find((g) => g.status === 'sorteado' && g.revelei === false && g.situacao !== 'bloqueado');
  return (
    <div className="tela-grupos">
      <div className="wrap topo-grupos">
        <section className="head">
          <h1 className="slab h2">Meus grupos</h1>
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
                <div className="nm">O sorteio saiu</div>
                <span className="cap">Descubra quem você tirou.</span>
              </div>
              <Link className="btn btn-gold" href={rota.quemTirei(portaFechada.id)}>Ver quem eu tirei</Link>
            </div>
          )}
        </section>
      </div>
      <section className="sheet">
        <div className="wrap inner">
          <div>
            <section className="list">
              <div className="ld-topo">
                <h2 className="slab h3">Deste ano</h2>
                {ativos.length > 0 && (
                  <Link className="ld-mais btn-mais-grupo" href={rota.criarGrupo()} aria-label="Criar grupo" title="Criar grupo">
                    <IconeMais /><span className="btn-mais-texto" aria-hidden="true">Criar grupo</span>
                  </Link>
                )}
              </div>
              {ativos.length ? (
                <div className="rows">
                  {ativos.map((g) => {
                    const s = situacao(g, hoje);
                    return (
                      <Link className="g g-ativo" key={g.id} href={g.situacao === 'bloqueado' ? rota.avisoDoGrupo(g.id) : rota.grupo(g.id)}>
                        <CapaPorta arte={g.capaArte} fotoUrl={g.temFoto && g.situacao !== 'bloqueado' ? rota.capaDoGrupo(g.id) : null} />
                        <div className="txt"><span className="nm">{g.nome}{g.souOrganizador && <span className="papel"> (você organiza)</span>}</span><span className="sub">{s.linha}</span></div>
                        <span className={`selo selo-${s.selo.tom}`}>{s.selo.texto}</span>
                        <IconeSeta className="seta" />
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="ld-vazia">
                  <p>Crie um grupo para a família ou a turma, ou digite abaixo o código que alguém te mandou.</p>
                  <Link className="btn btn-gold" href={rota.criarGrupo()}>Criar grupo</Link>
                </div>
              )}
            </section>
          </div>
          <div>
            <CampoCodigo
              rotulo="Código do convite"
              sobreVerde={false}
              ajuda="Digite o código que quem organiza mandou. Ele tem 8 letras e números."
            />
            <h2 className="slab h3">Natais passados</h2>
            {passados.length ? (
              <div className="rows old">
                {passados.map((g) => (
                  <div className="g g-passado" key={g.id}>
                    <CapaPorta arte={g.capaArte} fotoUrl={g.temFoto && g.situacao !== 'bloqueado' ? rota.capaDoGrupo(g.id) : null} />
                    <div className="txt">
                      <Link className="nm" href={g.situacao === 'bloqueado' ? rota.avisoDoGrupo(g.id) : rota.grupo(g.id)}>{g.nome}</Link>
                      {g.situacao === 'bloqueado'
                        ? <span className="sub">Bloqueado pela administração</span>
                        : <span className="sub">{g.totalMembros === 1 ? '1 pessoa' : `${g.totalMembros} pessoas`}{g.tirei ? ` · você tirou ${g.tirei}` : ''}{g.dataTroca ? ` · ${formatarData(g.dataTroca)}` : ''}{g.situacao === 'suspenso' ? ' · suspenso' : ''}</span>}
                    </div>
                    {g.souOrganizador && (
                      <Link className="botao-icone" href={rota.copiarGrupo(g.id)} aria-label={`Copiar o grupo ${g.nome}`} title="Copiar o grupo para o ano que vem">
                        <IconeCopiar />
                      </Link>
                    )}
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
