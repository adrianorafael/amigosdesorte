/**
 * Fale conosco e Atendimentos (spec 0003, fatia 1b). A pessoa lê só os próprios; a
 * administração lê pela via 2, depois de exigirAdmin(). O e-mail de contato de quem
 * escreveu sem entrar só aparece ao administrador por uma ação auditada.
 */
import 'server-only';
import { sql, ErroDeNegocio } from '@/lib/db';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { criarAvisos } from '@/lib/dados/avisos';
import { PRAZO_LGPD_DIAS } from '@/lib/servicos/administracao';
import type { Assunto, PedidoLgpd } from '@/lib/servicos/atendimentos';

export type NovoAtendimento = {
  assunto: Assunto;
  pedidoLgpd: PedidoLgpd | null;
  texto: string;
  usuarioId: string | null;
  emailContato: string | null;
  grupoId: string | null;
};

/** Grava e devolve o número do protocolo. Pedido LGPD ganha o prazo de 15 dias. */
export async function criarAtendimento(a: NovoAtendimento): Promise<number> {
  const [r] = await sql<{ id: string }[]>`
    insert into public.atendimentos (assunto, pedido_lgpd, texto, usuario_id, email_contato, grupo_id, prazo_em)
    values (${a.assunto}, ${a.pedidoLgpd}, ${a.texto}, ${a.usuarioId}, ${a.emailContato}, ${a.grupoId},
            ${a.assunto === 'lgpd' ? sql`now() + make_interval(days => ${PRAZO_LGPD_DIAS})` : null})
    returning id
  `;
  return Number(r!.id);
}

export type MeuAtendimento = {
  id: number;
  assunto: Assunto;
  status: 'aberto' | 'respondido' | 'arquivado';
  texto: string | null;
  resposta: string | null;
  criadoEm: Date;
  respondidoEm: Date | null;
};

export async function meusAtendimentos(usuarioId: string): Promise<MeuAtendimento[]> {
  const l = await sql<{ id: string; assunto: Assunto; status: MeuAtendimento['status']; texto: string | null; resposta: string | null; criado_em: Date; respondido_em: Date | null }[]>`
    select id, assunto, status, texto, resposta, criado_em, respondido_em from public.atendimentos
     where usuario_id = ${usuarioId} order by criado_em desc limit 20
  `;
  return l.map((x) => ({ id: Number(x.id), assunto: x.assunto, status: x.status, texto: x.texto, resposta: x.resposta, criadoEm: x.criado_em, respondidoEm: x.respondido_em }));
}

export type FiltroTipo = 'todos' | 'denuncias' | 'conta' | 'lgpd' | 'outros';
export type FiltroSituacao = 'abertos' | 'tratados';

export type ItemDaFila = {
  origem: 'atendimento' | 'denuncia';
  id: number;
  assunto: string;
  pedidoLgpd: string | null;
  texto: string | null;
  status: string;
  prazoEm: Date | null;
  criadoEm: Date;
  semLogin: boolean;
  grupoNome: string | null;
};

/**
 * A fila: atendimentos e denúncias juntos, os mais antigos primeiro entre os abertos e os
 * mais recentes primeiro entre os tratados (12 meses). Nunca traz quem denunciou.
 */
export async function listarFila(tipo: FiltroTipo, situacao: FiltroSituacao): Promise<ItemDaFila[]> {
  const abertos = situacao === 'abertos';
  const assuntos = tipo === 'conta' ? ['conta'] : tipo === 'lgpd' ? ['lgpd'] : tipo === 'outros' ? ['outro'] : tipo === 'denuncias' ? ['denuncia'] : ['conta', 'lgpd', 'denuncia', 'outro'];
  const atendimentos = await sql<{ id: string; assunto: string; pedido_lgpd: string | null; texto: string | null; status: string; prazo_em: Date | null; criado_em: Date; sem_login: boolean; nome: string | null }[]>`
    select a.id, a.assunto, a.pedido_lgpd, a.texto, a.status, a.prazo_em, a.criado_em, a.usuario_id is null as sem_login, g.nome
      from public.atendimentos a left join public.grupos g on g.id = a.grupo_id
     where a.assunto in ${sql(assuntos)}
       and ${abertos ? sql`a.status = 'aberto'` : sql`a.status <> 'aberto' and a.criado_em > now() - interval '12 months'`}
     order by a.criado_em ${abertos ? sql`asc` : sql`desc`} limit 100
  `;
  const itens: ItemDaFila[] = atendimentos.map((x) => ({
    origem: 'atendimento', id: Number(x.id), assunto: x.assunto, pedidoLgpd: x.pedido_lgpd, texto: x.texto, status: x.status,
    prazoEm: x.prazo_em, criadoEm: x.criado_em, semLogin: x.sem_login, grupoNome: x.nome,
  }));
  if (tipo === 'todos' || tipo === 'denuncias') {
    const denuncias = await sql<{ id: string; tipo: string; alvo_texto: string | null; motivo: string; status: string; criado_em: Date; nome: string | null }[]>`
      select d.id, d.tipo, d.alvo_texto, d.motivo, d.status, d.criado_em, g.nome
        from public.denuncias d left join public.grupos g on g.id = d.grupo_id
       where ${abertos ? sql`d.status = 'aberta'` : sql`d.status <> 'aberta'`}
       order by d.criado_em ${abertos ? sql`asc` : sql`desc`} limit 100
    `;
    for (const d of denuncias) {
      itens.push({
        origem: 'denuncia', id: Number(d.id), assunto: `denuncia_${d.tipo}`, pedidoLgpd: null, texto: d.alvo_texto ?? (d.motivo || null),
        status: d.status, prazoEm: null, criadoEm: d.criado_em, semLogin: false, grupoNome: d.nome,
      });
    }
  }
  return itens.sort((a, b) => (abertos ? a.criadoEm.getTime() - b.criadoEm.getTime() : b.criadoEm.getTime() - a.criadoEm.getTime()));
}

export type DetalheDoAtendimento = {
  id: number;
  assunto: Assunto;
  pedidoLgpd: PedidoLgpd | null;
  texto: string | null;
  status: string;
  prazoEm: Date | null;
  criadoEm: Date;
  resposta: string | null;
  respondidoEm: Date | null;
  semLogin: boolean;
  temEmail: boolean;
  grupoNome: string | null;
  autorApelido: string | null;
};

export async function lerAtendimento(id: number): Promise<DetalheDoAtendimento | null> {
  const [a] = await sql<{
    id: string; assunto: Assunto; pedido_lgpd: PedidoLgpd | null; texto: string | null; status: string; prazo_em: Date | null; criado_em: Date;
    resposta: string | null; respondido_em: Date | null; usuario_id: string | null; tem_email: boolean; nome: string | null; apelido: string | null;
  }[]>`
    select a.id, a.assunto, a.pedido_lgpd, a.texto, a.status, a.prazo_em, a.criado_em, a.resposta, a.respondido_em,
           a.usuario_id, a.email_contato is not null as tem_email, g.nome, p.apelido
      from public.atendimentos a left join public.grupos g on g.id = a.grupo_id left join public.perfis p on p.id = a.usuario_id
     where a.id = ${id}
  `;
  if (!a) return null;
  return {
    id: Number(a.id), assunto: a.assunto, pedidoLgpd: a.pedido_lgpd, texto: a.texto, status: a.status, prazoEm: a.prazo_em, criadoEm: a.criado_em,
    resposta: a.resposta, respondidoEm: a.respondido_em, semLogin: a.usuario_id === null, temEmail: a.tem_email, grupoNome: a.nome,
    autorApelido: a.apelido,
  };
}

/** Responde. Quem escreveu logado recebe um aviso; quem escreveu sem entrar, resposta pelo e-mail informado. */
export async function responderAtendimento(adminId: string, id: number, resposta: string): Promise<void> {
  await sql.begin(async (tx) => {
    const [a] = await tx<{ usuario_id: string | null }[]>`
      update public.atendimentos set status = 'respondido', resposta = ${resposta}, respondido_por = ${adminId}, respondido_em = now()
       where id = ${id} returning usuario_id
    `;
    if (!a) throw new ErroDeNegocio('Esse atendimento não existe mais.');
    if (a.usuario_id) {
      await criarAvisos(tx, [{ usuarioId: a.usuario_id, grupoId: null, tipo: 'atendimento_respondido', dados: { numero: id }, chaveUnica: `atendimento:${id}:${Date.now()}` }]);
    }
    await auditarAdmin(tx, { adminId, acao: 'admin.atendimento.responder', alvoTipo: 'atendimento', alvoId: String(id), motivo: null });
  });
}

export async function arquivarAtendimento(adminId: string, id: number, motivo: string): Promise<void> {
  await sql.begin(async (tx) => {
    const r = await tx`update public.atendimentos set status = 'arquivado' where id = ${id} and status = 'aberto' returning id`;
    if (!r.length) throw new ErroDeNegocio('Esse atendimento já foi tratado.');
    await auditarAdmin(tx, { adminId, acao: 'admin.atendimento.arquivar', alvoTipo: 'atendimento', alvoId: String(id), motivo });
  });
}

/** O e-mail de contato de quem escreveu sem entrar. Auditado, com motivo. */
export async function emailDoAtendimento(adminId: string, id: number, motivo: string): Promise<string | null> {
  return sql.begin(async (tx) => {
    const [a] = await tx<{ email_contato: string | null }[]>`select email_contato from public.atendimentos where id = ${id}`;
    await auditarAdmin(tx, { adminId, acao: 'admin.atendimento.ver_email', alvoTipo: 'atendimento', alvoId: String(id), motivo });
    return a?.email_contato ?? null;
  });
}
