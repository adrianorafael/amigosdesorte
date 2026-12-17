/**
 * Administração: consulta e ficha de pessoa (spec 0003, RF-202, RN-202). Nunca lê o
 * sorteio, a lista de desejos, conversas nem bloqueios de mensagens. Só a via 2, depois
 * de exigirAdmin().
 */
import 'server-only';
import { sql } from '@/lib/db';
import { normalizarEmail } from '@/lib/servicos/administracao';

/** RN-202: só e-mail exato (normalizado) ou id. */
export async function acharPessoa(consulta: { email?: string; id?: string }): Promise<string | null> {
  if (consulta.id) {
    const [p] = await sql<{ id: string }[]>`select id from public.perfis where id = ${consulta.id}`;
    return p?.id ?? null;
  }
  if (consulta.email) {
    const [u] = await sql<{ id: string }[]>`
      select u.id from auth.users u join public.perfis p on p.id = u.id
       where lower(u.email) = ${normalizarEmail(consulta.email)} limit 1
    `;
    return u?.id ?? null;
  }
  return null;
}

/**
 * A consulta auditada mais recente deste administrador a esta pessoa, nos últimos 30
 * minutos. Sem ela, a ficha não abre: toda leitura tem motivo (RN-201).
 */
export async function consultaRecente(adminId: string, alvoId: string): Promise<{ via: 'email' | 'id' } | null> {
  const [a] = await sql<{ via: string | null }[]>`
    select detalhes ->> 'via' as via from public.auditoria
     where usuario_id = ${adminId} and acao = 'admin.usuario.consultar' and alvo = ${alvoId}
       and criado_em > now() - interval '30 minutes'
     order by criado_em desc limit 1
  `;
  if (!a) return null;
  return { via: a.via === 'email' ? 'email' : 'id' };
}

export type Medida = {
  id: number;
  tipo: 'restricao' | 'suspensao' | 'banimento' | 'saida_forcada';
  categoria: string;
  motivo: string;
  inicio: Date;
  ate: Date | null;
  desfeitaEm: Date | null;
  ativa: boolean;
};

export type Ficha = {
  id: string;
  apelido: string | null;
  nomeCompleto: string | null;
  email: string | null;
  provedores: string[];
  criadoEm: Date;
  ultimoLogin: Date | null;
  participaDe: number;
  organiza: { id: string; nome: string; status: string }[];
  admin: boolean;
  dono: boolean;
  medidas: Medida[];
};

export async function fichaDaPessoa(id: string): Promise<Ficha | null> {
  const [p] = await sql<{
    apelido: string | null; nome_completo: string | null; criado_em: Date; email: string | null;
    last_sign_in_at: Date | null; papel: string | null; dono: string | null; participa: number;
  }[]>`
    select p.apelido, p.nome_completo, p.criado_em, u.email, u.last_sign_in_at,
           u.raw_app_meta_data ->> 'papel' as papel, u.raw_app_meta_data ->> 'dono' as dono,
           (select count(*)::int from public.membros m where m.usuario_id = p.id) as participa
      from public.perfis p join auth.users u on u.id = p.id
     where p.id = ${id}
  `;
  if (!p) return null;
  const provedores = await sql<{ provider: string }[]>`select distinct provider from auth.identities where user_id = ${id} order by provider`;
  const organiza = await sql<{ id: string; nome: string; status: string }[]>`
    select g.id, g.nome, g.status from public.grupos g join public.membros m on m.grupo_id = g.id
     where m.usuario_id = ${id} and m.papel = 'organizador' order by g.criado_em
  `;
  const medidas = await sql<{
    id: string; tipo: Medida['tipo']; categoria: string; motivo: string; inicio: Date; ate: Date | null; desfeita_em: Date | null; ativa: boolean;
  }[]>`
    select id, tipo, categoria, motivo, inicio, ate, desfeita_em,
           (desfeita_em is null and inicio <= now() and (ate is null or ate > now())) as ativa
      from public.sancoes where usuario_id = ${id} order by inicio desc limit 50
  `;
  return {
    id,
    apelido: p.apelido,
    nomeCompleto: p.nome_completo,
    email: p.email,
    provedores: provedores.map((x) => x.provider),
    criadoEm: p.criado_em,
    ultimoLogin: p.last_sign_in_at,
    participaDe: p.participa,
    organiza,
    admin: p.papel === 'admin',
    dono: p.dono === 'true',
    medidas: medidas.map((m) => ({
      id: Number(m.id), tipo: m.tipo, categoria: m.categoria, motivo: m.motivo, inicio: m.inicio, ate: m.ate, desfeitaEm: m.desfeita_em, ativa: m.ativa,
    })),
  };
}

/** Papel da conta-alvo, lido do Supabase Auth pela via 2 (RN-206). */
export async function papelDoAlvo(id: string): Promise<{ admin: boolean; dono: boolean; apelido: string | null } | null> {
  const [u] = await sql<{ papel: string | null; dono: string | null; apelido: string | null }[]>`
    select u.raw_app_meta_data ->> 'papel' as papel, u.raw_app_meta_data ->> 'dono' as dono, p.apelido
      from auth.users u join public.perfis p on p.id = u.id where u.id = ${id}
  `;
  if (!u) return null;
  return { admin: u.papel === 'admin', dono: u.dono === 'true', apelido: u.apelido };
}

export type MembroDaEquipe = { id: string; apelido: string | null; dono: boolean; desde: Date };

/** RN-224: quem tem o papel de administrador hoje. */
export async function listarEquipe(): Promise<MembroDaEquipe[]> {
  const l = await sql<{ id: string; apelido: string | null; dono: string | null; criado_em: Date }[]>`
    select u.id, p.apelido, u.raw_app_meta_data ->> 'dono' as dono, p.criado_em
      from auth.users u join public.perfis p on p.id = u.id
     where u.raw_app_meta_data ->> 'papel' = 'admin'
     order by (u.raw_app_meta_data ->> 'dono') = 'true' desc, p.apelido
  `;
  return l.map((x) => ({ id: x.id, apelido: x.apelido, dono: x.dono === 'true', desde: x.criado_em }));
}
