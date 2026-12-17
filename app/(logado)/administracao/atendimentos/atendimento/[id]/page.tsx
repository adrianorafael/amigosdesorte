import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirAdmin } from '@/lib/acesso';
import { lerAtendimento } from '@/lib/dados/atendimentos';
import { FormAdmin } from '@/components/admin/form-admin';
import { MenuDeOpcoes } from '@/components/menu-de-opcoes';
import { CampoMotivo } from '@/components/admin/campos';
import { VerEmail } from '@/components/admin/ver-email';
import { arquivarOAtendimento, responderAoAtendimento } from '@/actions/admin-atendimentos';
import { ASSUNTOS, PEDIDOS_LGPD } from '@/lib/servicos/atendimentos';
import { prazoApertado } from '@/lib/servicos/administracao';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Atendimento' };

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/** Um atendimento: texto, prazo da LGPD, resposta e arquivamento. O e-mail só com motivo. */
export default async function Atendimento({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) notFound();
  const a = await lerAtendimento(id);
  if (!a) notFound();
  const aberto = a.status === 'aberto';
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" href={rota.atendimentos()}><span aria-hidden="true">‹</span>&nbsp;Atendimentos</Link>
        <h1 className="slab h2">Atendimento nº {a.id}</h1>
        <p className="cap" style={{ marginTop: 8 }}>
          {ASSUNTOS[a.assunto]}{a.pedidoLgpd ? ` · ${PEDIDOS_LGPD[a.pedidoLgpd]}` : ''} · {quando(a.criadoEm)}
        </p>
      </div>
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section className="pilha">
            {a.prazoEm && aberto && <p className={prazoApertado(a.prazoEm) ? 'alerta' : 'cartao'}>Prazo da LGPD para responder: {quando(a.prazoEm)}.</p>}
            <p><strong>De:</strong> {a.semLogin ? 'pessoa sem login' : (a.autorApelido ?? 'conta apagada')}{a.grupoNome ? ` · grupo ${a.grupoNome}` : ''}</p>
            {a.texto ? <blockquote className="cartao">{a.texto}</blockquote> : <p>O texto já foi apagado pelo prazo de retenção.</p>}
          </section>
          {a.resposta && (
            <section className="pilha">
              <h2 className="slab h3">Resposta</h2>
              <p className="cartao">{a.resposta}</p>
              {a.respondidoEm && <p className="sub">Respondido em {quando(a.respondidoEm)}.</p>}
            </section>
          )}
          {a.semLogin && a.temEmail && (
            <section className="pilha">
              <h2 className="slab h3">Responder pelo e-mail informado</h2>
              <p>O site não envia e-mail. Escreva a resposta aqui para guardar o registro e responda pelo e-mail informado.</p>
              <VerEmail id={a.id} />
            </section>
          )}
          {aberto && (
            <>
              <section className="pilha">
                <h2 className="slab h3">Responder</h2>
                {!a.semLogin && <p>A pessoa recebe um aviso no site e lê a resposta no Fale conosco.</p>}
                <FormAdmin acao={responderAoAtendimento} botao="Enviar a resposta" enviando="Enviando" sucesso="Resposta registrada.">
                  <input type="hidden" name="id" value={String(a.id)} />
                  <div className="field">
                    <label className="label" htmlFor="resposta">Resposta</label>
                    <textarea id="resposta" name="resposta" className="input" rows={6} maxLength={2000} required />
                  </div>
                </FormAdmin>
              </section>
              <div className="linha-com-opcoes">
                <span className="cap">Mais opções</span>
                <MenuDeOpcoes rotulo={`Opções do atendimento nº ${a.id}`} itens={[
                  { rotulo: 'Encerrar sem resposta', perigo: true, confirmar: {
                    acao: arquivarOAtendimento, campos: { id: String(a.id) },
                    titulo: 'Encerrar sem resposta?', botao: 'Encerrar', enviando: 'Encerrando',
                    texto: (<><p>O atendimento sai da fila de abertos. A pessoa não recebe aviso.</p><CampoMotivo id="arquivar-motivo" dica="De 10 a 500 caracteres. Fica na auditoria." /></>),
                  } },
                ]} />
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
