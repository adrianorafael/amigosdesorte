import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { rota } from '@/lib/rotas';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarMeusDesejos } from '@/lib/dados/membros';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { FormDesejo } from '@/components/form-desejo';
import { ItemDeDesejo } from '@/components/item-de-desejo';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarDesejo, reordenarDesejos } from '@/actions/conteudo';

export const metadata: Metadata = { title: 'Minha lista de desejos' };

const reais = (c: number | null) => (c === null ? '' : (c / 100).toFixed(2).replace('.', ',').replace(',00', ''));

export default async function ListaDeDesejos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  if (!membro.participaSorteio) notFound();
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const desejos = await listarMeusDesejos(id, sessao.usuarioId);
  const edita = grupo.status !== 'encerrado';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Minha lista de desejos"
        quemVe="Só você vê esta lista e, depois do sorteio, quem te tirar. Os outros veem apenas se a lista está pronta." />
      <div className="sheet">
        <div className="wrap miolo">
          {edita && desejos.length < 20 && (
            <section aria-labelledby="t-adicionar">
              <h2 className="slab h3" id="t-adicionar" style={{ marginBottom: 6 }}>{desejos.length === 0 ? 'Comece pela primeira ideia' : 'Adicionar um desejo'}</h2>
              {desejos.length === 0 && <p style={{ marginBottom: 12 }}>Pode ser simples: um livro, uma caneca, um chocolate. Dá para mudar depois.</p>}
              <FormDesejo grupoId={id} rotulo="Adicionar à lista" />
            </section>
          )}
          <section aria-labelledby="t-lista" style={{ marginTop: 34 }}>
            <h2 className="slab h3" id="t-lista" style={{ marginBottom: 12 }}>Na sua lista ({desejos.length} de 20)</h2>
            {desejos.length === 0 && <p>Os seus desejos aparecem aqui.</p>}
            {desejos.length > 0 && (
              <div className="rows wl">
                {desejos.map((d, i) => (
                  <div key={d.id} style={{ display: 'block' }}>
                    <div className="rows" style={{ margin: 0 }}><ItemDeDesejo d={d} /></div>
                    {edita && (
                      <details style={{ marginTop: 8 }}>
                        <summary className="btn-link" style={{ display: 'inline-flex', alignItems: 'center' }}>Mudar este desejo</summary>
                        <div style={{ marginTop: 12 }}>
                          <FormDesejo grupoId={id} rotulo="Salvar desejo"
                            desejo={{ id: d.id, titulo: d.titulo, observacao: d.observacao ?? '', preco: reais(d.precoCentavos), link: d.link ?? '' }} />
                          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 12 }}>
                            {i > 0 && <BotaoDeAcao acao={reordenarDesejos} campos={{ grupoId: id, id: String(d.id), direcao: 'cima' }} rotulo="Subir na lista" enviando="Movendo" className="btn-link" />}
                            {i < desejos.length - 1 && <BotaoDeAcao acao={reordenarDesejos} campos={{ grupoId: id, id: String(d.id), direcao: 'baixo' }} rotulo="Descer na lista" enviando="Movendo" className="btn-link" />}
                            <BotaoDeAcao acao={apagarDesejo} campos={{ grupoId: id, id: String(d.id) }} rotulo="Apagar este desejo" enviando="Apagando" className="btn-link"
                              confirmar={{ botao: 'Apagar desejo', texto: <p>&ldquo;{d.titulo}&rdquo; sai da sua lista.</p> }} />
                          </div>
                        </div>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
          {desejos.length >= 20 && <p className="hint" style={{ marginTop: 16 }}>Sua lista chegou a 20 desejos, o máximo. Apague algum para incluir outro.</p>}
          {!edita && <p className="hint" style={{ marginTop: 16 }}>Este grupo já foi encerrado. A lista fica só para leitura.</p>}
          <Link className="btn btn-outline" style={{ marginTop: 34 }} transitionTypes={['nav-back']} href={rota.grupo(id)}>Pronto, voltar para {grupo.nome}</Link>
        </div>
      </div>
    </div>
  );
}
