/**
 * Painel da administração (spec 0003, RF-200): números da fila de trabalho, exatos. Nada
 * de métrica de uso, nada por grupo ou por pessoa.
 */
import 'server-only';
import { sql } from '@/lib/db';

export type Painel = {
  denunciasAbertas: number;
  atendimentosAbertos: number;
  lgpdPertoDoPrazo: number;
  medidasAtivas: number;
  revisoesPendentes: number;
  tarefaDiaria: { em: Date; ok: boolean } | null;
};

export async function lerPainel(): Promise<Painel> {
  const [n] = await sql<{ denuncias: number; atendimentos: number; lgpd: number; medidas: number; revisoes: number }[]>`
    select
      (select count(*)::int from public.denuncias where status = 'aberta') as denuncias,
      (select count(*)::int from public.atendimentos where status = 'aberto') as atendimentos,
      (select count(*)::int from public.atendimentos
        where status = 'aberto' and assunto = 'lgpd' and prazo_em < now() + interval '3 days') as lgpd,
      (select count(*)::int from public.sancoes
        where desfeita_em is null and tipo <> 'saida_forcada' and inicio <= now() and (ate is null or ate > now())) as medidas,
      (select count(*)::int from public.sancoes
        where revisao_pedida_em is not null and revisao_respondida_em is null) as revisoes
  `;
  const [t] = await sql<{ acao: string; criado_em: Date }[]>`
    select acao, criado_em from public.auditoria where acao in ('tarefa.diaria', 'tarefa.diaria.falhou')
     order by criado_em desc limit 1
  `;
  return {
    denunciasAbertas: n?.denuncias ?? 0,
    atendimentosAbertos: n?.atendimentos ?? 0,
    lgpdPertoDoPrazo: n?.lgpd ?? 0,
    medidasAtivas: n?.medidas ?? 0,
    revisoesPendentes: n?.revisoes ?? 0,
    tarefaDiaria: t ? { em: t.criado_em, ok: t.acao === 'tarefa.diaria' } : null,
  };
}

export type LinhaDeAuditoria = {
  id: number;
  apelido: string | null;
  acao: string;
  alvoTipo: string | null;
  alvo: string | null;
  motivo: string | null;
  criadoEm: Date;
};

export const POR_PAGINA_AUDITORIA = 50;

/** Só ações `admin.*` (seção 6.3): as ações comuns não viram linha do tempo de ninguém. */
export async function listarAuditoriaAdmin(pagina: number): Promise<{ linhas: LinhaDeAuditoria[]; temMais: boolean }> {
  const l = await sql<{ id: string; apelido: string | null; acao: string; alvo_tipo: string | null; alvo: string | null; motivo: string | null; criado_em: Date }[]>`
    select a.id, p.apelido, a.acao, a.alvo_tipo, a.alvo, a.motivo, a.criado_em
      from public.auditoria a left join public.perfis p on p.id = a.usuario_id
     where a.acao like 'admin.%'
     order by a.criado_em desc, a.id desc
     limit ${POR_PAGINA_AUDITORIA + 1} offset ${(pagina - 1) * POR_PAGINA_AUDITORIA}
  `;
  return {
    linhas: l.slice(0, POR_PAGINA_AUDITORIA).map((x) => ({
      id: Number(x.id), apelido: x.apelido, acao: x.acao, alvoTipo: x.alvo_tipo, alvo: x.alvo, motivo: x.motivo, criadoEm: x.criado_em,
    })),
    temMais: l.length > POR_PAGINA_AUDITORIA,
  };
}
