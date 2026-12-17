import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { quemEuTirei } from '@/lib/dados/segredo';
import { lerConversa, conversaSilenciada, type Lado } from '@/lib/dados/mensagens-anonimas';
import { criarClienteServidor } from '@/lib/supabase/server';
import { FormMensagem } from './form-mensagem';
import { BotaoDeAcao } from './botao-de-acao';
import { Lembrete } from './lembrete';
import { IconeCadeado } from './icones';
import { silenciarConversa } from '@/actions/mensagens';
import { denunciarMensagem } from '@/actions/denuncias';
import { rota } from '@/lib/rotas';

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}

/** As duas conversas anônimas da pessoa no grupo (RN-33). */
export async function TelaMensagens({ grupoId, lado }: { grupoId: string; lado: Lado }) {
  if (!ehUuid(grupoId)) notFound();
  const { sessao, membro } = await exigirMembro(grupoId);
  if (!membro.participaSorteio) notFound();
  const grupo = await lerGrupo(grupoId);
  if (!grupo) notFound();
  const par = await quemEuTirei(grupoId, sessao.usuarioId);
  if (!par) {
    return (
      <div className="tela-mensagens wrap" style={{ paddingTop: 20 }}>
        <h1 className="slab h2">Mensagens anônimas</h1>
        <p className="lead" style={{ margin: '12px 0 24px' }}>As conversas abrem depois do sorteio.</p>
        <Link className="btn btn-gold auto" href={rota.grupo(grupoId)}>Voltar para o grupo</Link>
      </div>
    );
  }
  // O nome de quem tirei só aparece depois que a porta foi aberta.
  let apelidoTirado: string | null = null;
  if (par.revelado) {
    const supabase = await criarClienteServidor();
    const { data } = await supabase.from('perfis').select('apelido').eq('id', par.presenteadoId).maybeSingle();
    apelidoTirado = data?.apelido ?? null;
  }
  const conversa = (await lerConversa(grupoId, sessao.usuarioId, lado)) ?? [];
  const recebidas = (await lerConversa(grupoId, sessao.usuarioId, 'de-quem-me-tirou')) ?? [];
  const silenciada = lado === 'de-quem-me-tirou' ? await conversaSilenciada(grupoId, sessao.usuarioId) : false;
  const encerrado = grupo.status === 'encerrado';
  const outro = lado === 'para-quem-tirei' ? (apelidoTirado ?? 'quem você tirou') : 'Seu amigo secreto';
  const podeEscrever = !encerrado && !(lado === 'para-quem-tirei' && !par.revelado);

  return (
    <div className="tela-mensagens">
      <div className="wrap split">
        <section className="head">
          <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.mensagens(grupoId)} aria-label="Voltar para Mensagens"><span aria-hidden="true">‹</span>&nbsp;Mensagens</Link>
          <h1 className="slab h2" style={{ marginTop: 10 }}>Mensagens anônimas</h1>
          <p className="lead">Pergunte o tamanho, a cor, o que a pessoa já tem. Ninguém vê o seu nome, nem quem organiza.</p>
          <nav className="doors" aria-label="Conversas">
            <Link className={`door ${lado === 'para-quem-tirei' ? 'on' : ''}`} href={rota.paraQuemTirei(grupoId)} aria-current={lado === 'para-quem-tirei' ? 'page' : undefined}>
              <span>Para quem você tirou</span><b>{apelidoTirado ?? '?'}</b>
            </Link>
            <Link className={`door ${lado === 'de-quem-me-tirou' ? 'on' : ''}`} href={rota.deQuemMeTirou(grupoId)} aria-current={lado === 'de-quem-me-tirou' ? 'page' : undefined}>
              <span>De quem te tirou</span><b>???</b>
              {lado !== 'de-quem-me-tirou' && recebidas.some((m) => !m.minha) && <small>{recebidas.filter((m) => !m.minha).length} recebidas</small>}
            </Link>
          </nav>
        </section>
        <section className="sheet">
          <h2 className="slab h3">{lado === 'para-quem-tirei' ? `Você e ${outro}` : 'Você e o seu amigo secreto'}</h2>
          <span className="hint">
            {lado === 'para-quem-tirei' ? `${apelidoTirado ?? 'A pessoa'} vê "Seu amigo secreto" no lugar do seu nome.` : 'Você não sabe quem é, e a pessoa sabe que é você. Responda à vontade.'}
          </span>
          {lado === 'para-quem-tirei' && par.revelado && !encerrado && (
            <p className="hint">
              Prefere assinar? <Link className="link" href={rota.conversaPrivada(grupoId, par.presenteadoId)}>Mandar com meu nome</Link>
            </p>
          )}
          {lado === 'para-quem-tirei' && !par.revelado && (
            <p className="alerta">Abra a sua porta primeiro para saber com quem está falando. <Link className="link" href={rota.minhaPorta(grupoId)}>Abrir a porta</Link></p>
          )}
          <div className="thread" role="log" aria-live="polite">
            {conversa.length === 0 && <p>Nenhuma mensagem ainda. Pergunte o tamanho, a cor, o que a pessoa já tem.</p>}
            {conversa.map((m) => (
              <div key={m.id} className={`msg ${m.minha ? 'me' : 'them'}`}>
                {m.texto}
                <small>{m.minha ? 'Você' : outro} · {quando(m.criadoEm)}</small>
                {!m.minha && lado === 'de-quem-me-tirou' && (
                  <BotaoDeAcao acao={denunciarMensagem} campos={{ grupoId, id: String(m.id) }} rotulo="Denunciar" enviando="Enviando" className="btn-link"
                    confirmar={{ botao: 'Denunciar mensagem', texto: <p>O texto desta mensagem vai para a equipe do site. Ninguém fica sabendo quem escreveu, nem você.</p> }}
                    sucesso="Denúncia recebida." />
                )}
              </div>
            ))}
          </div>
          {silenciada && <p className="hint">Você silenciou esta conversa. Seu amigo secreto não consegue mais te escrever.</p>}
          {podeEscrever && !(silenciada && lado === 'para-quem-tirei') && (
            <FormMensagem grupoId={grupoId} lado={lado} placeholder={lado === 'para-quem-tirei' ? `Escrever para ${apelidoTirado ?? 'quem você tirou'}` : 'Responder ao seu amigo secreto'} />
          )}
          {encerrado && <p className="hint">Este grupo já foi encerrado. A conversa fica só para leitura.</p>}
          {lado === 'de-quem-me-tirou' && !silenciada && !encerrado && (
            <div style={{ marginTop: 16 }}>
              <BotaoDeAcao acao={silenciarConversa} campos={{ grupoId }} rotulo="Silenciar esta conversa" enviando="Silenciando" className="btn-link"
                confirmar={{ botao: 'Silenciar', texto: <p>Seu amigo secreto não consegue mais te mandar mensagens neste sorteio. Não dá para desfazer.</p> }} />
            </div>
          )}
          <Lembrete icone={<IconeCadeado />}>Se quem organiza refizer o sorteio, as conversas começam do zero e todo mundo é avisado.</Lembrete>
        </section>
      </div>
    </div>
  );
}
