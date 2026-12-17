import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { quemEuTirei } from '@/lib/dados/segredo';
import { lerConversa } from '@/lib/dados/mensagens-anonimas';
import { listarContatos } from '@/lib/dados/mensagens-privadas';
import { criarClienteServidor } from '@/lib/supabase/server';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Mensagens' };
export const dynamic = 'force-dynamic';

const novas = (n: number) => (n === 1 ? '1 nova' : `${n} novas`);

/**
 * Central de mensagens do grupo (adendo 1). No topo, as duas conversas anônimas, para quem
 * participa de um sorteio ativo. Embaixo, as outras pessoas do grupo para mensagem com nome,
 * na mesma ordem para todo mundo. Só quem tirou alguém, e só depois de abrir a porta, vê a
 * linha dessa pessoa levar à conversa anônima: antes disso, a linha seria uma pista.
 */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const [par, contatos] = await Promise.all([
    membro.participaSorteio ? quemEuTirei(id, sessao.usuarioId) : Promise.resolve(null),
    listarContatos(id, sessao.usuarioId),
  ]);
  const tiradoVisivel = par?.revelado ? par.presenteadoId : null;
  let apelidoTirado: string | null = null;
  if (tiradoVisivel) {
    const supabase = await criarClienteServidor();
    const { data } = await supabase.from('perfis').select('apelido').eq('id', tiradoVisivel).maybeSingle();
    apelidoTirado = data?.apelido ?? null;
  }
  const recebidas = par ? ((await lerConversa(id, sessao.usuarioId, 'de-quem-me-tirou')) ?? []).filter((m) => !m.minha).length : 0;

  return (
    <div className="tela-mensagens">
      <div className="wrap split">
        <section className="head">
          <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupo(id)} aria-label={`Voltar para ${grupo.nome}`}><span aria-hidden="true">‹</span>&nbsp;{grupo.nome}</Link>
          <h1 className="slab h2" style={{ marginTop: 10 }}>Mensagens</h1>
          <p className="lead">Converse com a turma do grupo. Cada conversa é lida só por quem está nela, nem quem organiza vê.</p>
          {par ? (
            <nav className="doors" aria-label="Conversas anônimas">
              <Link className="door" href={rota.paraQuemTirei(id)}>
                <span>Para quem você tirou</span><b>{apelidoTirado ?? '?'}</b>
              </Link>
              <Link className="door" href={rota.deQuemMeTirou(id)}>
                <span>De quem te tirou</span><b>???</b>
                {recebidas > 0 && <small>{recebidas === 1 ? '1 recebida' : `${recebidas} recebidas`}</small>}
              </Link>
            </nav>
          ) : membro.participaSorteio && grupo.status === 'aberto' ? (
            <p className="lead" style={{ marginTop: 16 }}>As conversas anônimas com o seu amigo secreto abrem depois do sorteio.</p>
          ) : null}
        </section>
        <section className="sheet" aria-labelledby="t-privadas">
          <h2 className="slab h3" id="t-privadas">Mensagens privadas</h2>
          <span className="hint">Com o seu nome. Só vocês dois leem a conversa.</span>
          {contatos.length === 0 ? (
            <div className="turma-convidar">
              <p>Só você por enquanto. Mande o link ou o código do grupo.</p>
              <Link className="btn btn-gold btn-small" href={rota.chamarATurma(id)}>Convidar</Link>
            </div>
          ) : (
            <ul className="rows atalhos contatos">
              {contatos.map((c) =>
                c.usuarioId === tiradoVisivel ? (
                  <li key={c.usuarioId} className="duplo">
                    <Link href={rota.paraQuemTirei(id)}>
                      <span className="nm">{c.apelido}<span className="sub">Anônimo: você aparece como Seu amigo secreto</span></span>
                      <span className="seta" aria-hidden="true">›</span>
                    </Link>
                    <Link className="com-nome" href={rota.conversaPrivada(id, c.usuarioId)}>
                      Mandar com meu nome{c.novas > 0 && <span className="v no">, {novas(c.novas)}</span>}
                    </Link>
                  </li>
                ) : (
                  <li key={c.usuarioId}>
                    <Link href={rota.conversaPrivada(id, c.usuarioId)}>
                      <span className="nm">{c.apelido}</span>
                      {c.novas > 0 && <span className="v no"><span className="sr-only">, </span>{novas(c.novas)}</span>}
                      <span className="seta" aria-hidden="true">›</span>
                    </Link>
                  </li>
                ),
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
