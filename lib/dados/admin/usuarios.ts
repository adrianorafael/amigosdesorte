/**
 * Administração: lista, consulta e ficha de pessoa (spec 0003, RF-202, RN-202 e seção 15).
 * Nunca lê o sorteio, a lista de desejos, conversas nem bloqueios de mensagens. Só a via 2,
 * depois de exigirAdmin().
 */
import 'server-only';
import { sql } from '@/lib/db';
import { ehEmailInterno } from '@/lib/sessao-pelo-celular';
import { normalizarEmail, padraoDeBusca, type EstadoDaConta } from '@/lib/servicos/administracao';

/** Um grupo da pessoa, com o papel dela. Só nome e papel: nada do sorteio. */
export type GrupoDaPessoa = { id: string; nome: string; papel: 'organizador' | 'participante'; status: string };

export type PessoaDaLista = {
  id: string;
  apelido: string | null;
  nomeCompleto: string | null;
  /** E-mail de contato; null na conta que entra só pelo celular (e-mail interno). */
  email: string | null;
  celular: string | null;
  criadoEm: Date;
  ultimoLogin: Date | null;
  estado: EstadoDaConta;
  admin: boolean;
  dono: boolean;
  grupos: GrupoDaPessoa[];
};

/** Cursor da lista: a data do cadastro e o id da última linha da página anterior. */
export type CursorDaLista = { criadoEm: string; id: string };

export const TAMANHO_DA_PAGINA = 30;

type LinhaDaLista = {
  id: string; apelido: string | null; nome_completo: string | null; email: string | null; celular: string | null;
  criado_em: Date; last_sign_in_at: Date | null; estado: EstadoDaConta; papel: string | null; dono: string | null;
  grupos: GrupoDaPessoa[] | null;
};

/**
 * Seção 15. Todas as contas, as mais novas primeiro, de 30 em 30 pelo cursor (sem query
 * string). Filtro por estado e busca por nome, apelido, e-mail ou celular **da pessoa**,
 * sempre parametrizada; nunca por nome de grupo.
 */
export async function listarUsuarios(filtro: {
  estado: EstadoDaConta | null;
  busca: string;
  cursor: CursorDaLista | null;
}): Promise<{ pessoas: PessoaDaLista[]; proximo: CursorDaLista | null }> {
  const padrao = padraoDeBusca(filtro.busca);
  const digitos = filtro.busca.replace(/\D/g, '');
  const padraoDoCelular = digitos.length >= 4 ? `%${digitos}%` : null;
  const cursorData = filtro.cursor?.criadoEm ?? null;
  const cursorId = filtro.cursor?.id ?? null;
  const linhas = await sql<LinhaDaLista[]>`
    select * from (
      select p.id, p.apelido, p.nome_completo, u.email, c.numero as celular, p.criado_em, u.last_sign_in_at,
             case m.tipo when 'banimento' then 'banida' when 'suspensao' then 'bloqueada'
                         when 'restricao' then 'suspensa' else 'ativa' end as estado,
             u.raw_app_meta_data ->> 'papel' as papel, u.raw_app_meta_data ->> 'dono' as dono,
             (select json_agg(json_build_object('id', g.id, 'nome', g.nome, 'papel', mb.papel, 'status', g.status)
                              order by g.criado_em)
                from public.membros mb join public.grupos g on g.id = mb.grupo_id
               where mb.usuario_id = p.id) as grupos
        from public.perfis p
        join auth.users u on u.id = p.id
        left join public.celulares c on c.usuario_id = p.id
        left join lateral (
          select s.tipo from public.sancoes s
           where s.usuario_id = p.id and s.tipo in ('restricao', 'suspensao', 'banimento')
             and s.desfeita_em is null and s.inicio <= now() and (s.ate is null or s.ate > now())
           order by case s.tipo when 'banimento' then 0 when 'suspensao' then 1 else 2 end
           limit 1
        ) m on true
       where (${padrao}::text is null
              or p.nome_completo ilike ${padrao}::text or p.apelido ilike ${padrao}::text or u.email ilike ${padrao}::text
              or (${padraoDoCelular}::text is not null and c.numero like ${padraoDoCelular}::text))
         and (${cursorData}::timestamptz is null or (p.criado_em, p.id) < (${cursorData}::timestamptz, ${cursorId}::uuid))
    ) x
     where (${filtro.estado}::text is null or x.estado = ${filtro.estado}::text)
     order by x.criado_em desc, x.id desc
     limit ${TAMANHO_DA_PAGINA + 1}
  `;
  const pagina = linhas.slice(0, TAMANHO_DA_PAGINA);
  const ultima = pagina[pagina.length - 1];
  return {
    pessoas: pagina.map((l) => ({
      id: l.id,
      apelido: l.apelido,
      nomeCompleto: l.nome_completo,
      email: ehEmailInterno(l.email) ? null : l.email,
      celular: l.celular,
      criadoEm: l.criado_em,
      ultimoLogin: l.last_sign_in_at,
      estado: l.estado,
      admin: l.papel === 'admin',
      dono: l.dono === 'true',
      grupos: l.grupos ?? [],
    })),
    proximo: linhas.length > TAMANHO_DA_PAGINA && ultima ? { criadoEm: ultima.criado_em.toISOString(), id: ultima.id } : null,
  };
}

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
 * Houve consulta auditada deste administrador a esta pessoa nos últimos 30 minutos? Sem ela,
 * abrir a ficha grava uma nova (RN-201): toda leitura fica registrada.
 */
export async function consultaRecente(adminId: string, alvoId: string): Promise<boolean> {
  const [a] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.auditoria
     where usuario_id = ${adminId} and acao = 'admin.usuario.consultar' and alvo = ${alvoId}
       and criado_em > now() - interval '30 minutes'
  `;
  return (a?.n ?? 0) > 0;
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
  /** Seção 15: todos os grupos da pessoa, com o papel. Nada do sorteio. */
  grupos: GrupoDaPessoa[];
  celular: string | null;
  admin: boolean;
  dono: boolean;
  medidas: Medida[];
};

export async function fichaDaPessoa(id: string): Promise<Ficha | null> {
  const [p] = await sql<{
    apelido: string | null; nome_completo: string | null; criado_em: Date; email: string | null;
    last_sign_in_at: Date | null; papel: string | null; dono: string | null; participa: number; celular: string | null;
  }[]>`
    select p.apelido, p.nome_completo, p.criado_em, u.email, u.last_sign_in_at,
           (select c.numero from public.celulares c where c.usuario_id = p.id) as celular,
           u.raw_app_meta_data ->> 'papel' as papel, u.raw_app_meta_data ->> 'dono' as dono,
           (select count(*)::int from public.membros m where m.usuario_id = p.id) as participa
      from public.perfis p join auth.users u on u.id = p.id
     where p.id = ${id}
  `;
  if (!p) return null;
  const provedores = await sql<{ provider: string }[]>`select distinct provider from auth.identities where user_id = ${id} order by provider`;
  const grupos = await sql<GrupoDaPessoa[]>`
    select g.id, g.nome, m.papel, g.status from public.grupos g join public.membros m on m.grupo_id = g.id
     where m.usuario_id = ${id} order by g.criado_em
  `;
  const organiza = grupos.filter((g) => g.papel === 'organizador').map(({ id: gid, nome, status }) => ({ id: gid, nome, status }));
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
    email: ehEmailInterno(p.email) ? null : p.email,
    celular: p.celular,
    grupos: [...grupos],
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
