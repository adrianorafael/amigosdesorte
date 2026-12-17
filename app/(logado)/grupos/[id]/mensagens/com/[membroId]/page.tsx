import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { quemEuTirei } from '@/lib/dados/segredo';
import { euBloqueei, lerConversaPrivada, outraPessoaDoGrupo } from '@/lib/dados/mensagens-privadas';
import { FormMensagemPrivada } from '@/components/form-mensagem-privada';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { bloquearNasMensagens, desbloquearNasMensagens } from '@/actions/mensagens-privadas';
import { denunciarMensagemPrivada } from '@/actions/denuncias';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Mensagens' };
export const dynamic = 'force-dynamic';

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}

/**
 * Conversa com nome com outra pessoa do grupo (adendo 1, RN-41). O `membroId` da rota é
 * conferido no servidor como membro do mesmo grupo; qualquer outro valor dá 404. A tela é a
 * mesma para todo mundo: só quem tirou a outra pessoa, depois de abrir a porta, vê o alerta
 * e o atalho para o canal anônimo.
 */
export default async function Pagina({ params }: { params: Promise<{ id: string; membroId: string }> }) {
  const { id, membroId } = await params;
  if (!ehUuid(id) || !ehUuid(membroId)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const outro = await outraPessoaDoGrupo(id, sessao.usuarioId, membroId);
  if (!outro) notFound();
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const [par, bloqueei, conversa] = await Promise.all([
    membro.participaSorteio ? quemEuTirei(id, sessao.usuarioId) : Promise.resolve(null),
    euBloqueei(id, sessao.usuarioId, outro.usuarioId),
    lerConversaPrivada(id, sessao.usuarioId, outro.usuarioId),
  ]);
  const tireiEssaPessoa = Boolean(par?.revelado && par.presenteadoId === outro.usuarioId);
  const encerrado = grupo.status === 'encerrado';
  const campos = { grupoId: id, para: outro.usuarioId };

  return (
    <div className="tela-mensagens">
      <div className="wrap split">
        <section className="head">
          <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.mensagens(id)} aria-label="Voltar para Mensagens"><span aria-hidden="true">‹</span>&nbsp;Mensagens</Link>
          <h1 className="slab h2" style={{ marginTop: 10 }}>Você e {outro.apelido}</h1>
          <p className="lead">Mensagem com o seu nome. Só vocês dois leem esta conversa, nem quem organiza vê.</p>
        </section>
        <section className="sheet">
          <h2 className="slab h3">Conversa com {outro.apelido}</h2>
          <span className="hint">{outro.apelido} vê o seu apelido em cada mensagem.</span>
          {tireiEssaPessoa && (
            <p className="alerta">
              Isso não revela que você tirou essa pessoa, mas o que você escrever pode.{' '}
              <Link className="link" href={rota.paraQuemTirei(id)}>Escrever sem o meu nome</Link>
            </p>
          )}
          <div className="thread" role="log" aria-live="polite">
            {conversa.length === 0 && <p>Nenhuma mensagem ainda. Combine o que quiser, só vocês dois leem.</p>}
            {conversa.map((m) => (
              <div key={m.id} className={`msg ${m.minha ? 'me' : 'them'}`}>
                {m.texto}
                <small>{m.minha ? 'Você' : outro.apelido} · {quando(m.criadoEm)}</small>
                {!m.minha && (
                  <BotaoDeAcao acao={denunciarMensagemPrivada} campos={{ grupoId: id, id: String(m.id) }} rotulo="Denunciar" enviando="Enviando" className="btn-link"
                    confirmar={{ botao: 'Denunciar mensagem', texto: <p>O texto desta mensagem vai para a equipe do site, sem o nome de quem escreveu nem o seu.</p> }}
                    sucesso="Denúncia recebida." />
                )}
              </div>
            ))}
          </div>
          {encerrado && <p className="hint">Este grupo já foi encerrado. A conversa fica só para leitura.</p>}
          {!encerrado && bloqueei && <p className="hint">Você bloqueou {outro.apelido} neste grupo. Nenhum dos dois manda mensagem com nome ao outro até você desbloquear.</p>}
          {!encerrado && !bloqueei && <FormMensagemPrivada grupoId={id} para={outro.usuarioId} placeholder={`Escrever para ${outro.apelido}`} />}
          {!encerrado && (
            <div style={{ marginTop: 16 }}>
              {bloqueei ? (
                <BotaoDeAcao acao={desbloquearNasMensagens} campos={campos} rotulo={`Desbloquear ${outro.apelido}`} enviando="Desbloqueando" className="btn-link" />
              ) : (
                <BotaoDeAcao acao={bloquearNasMensagens} campos={campos} rotulo={`Bloquear ${outro.apelido}`} enviando="Bloqueando" className="btn-link"
                  confirmar={{ botao: 'Bloquear', texto: <p>{outro.apelido} não consegue mais te mandar mensagem com nome neste grupo. A pessoa não fica sabendo do bloqueio. Dá para desbloquear depois.</p> }} />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
