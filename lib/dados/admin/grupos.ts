/**
 * Administração > Grupos (spec 0003, seção 16): a lista, a ficha, a auditoria de cada grupo
 * e as medidas de bloquear e suspender. Via 2, sempre depois de exigirAdmin().
 *
 * Regra 4: nenhuma consulta daqui recebe nome de grupo. A lista filtra só por estado e anda
 * por cursor; a ficha abre pelo id. Nada daqui lê o sorteio (só se ele existe, pelo estado),
 * conversas, listas, nome ou idade de criança.
 */
import 'server-only';
import { sql, ErroDeNegocio } from '@/lib/db';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { criarAvisos } from '@/lib/dados/avisos';
import {
  decodificarCursorDeGrupos, codificarCursorDeGrupos, GRUPOS_POR_PAGINA, EVENTOS_POR_PAGINA, prefixosDoFiltro,
  type FiltroDeEventos, type FiltroDeGrupos, type MedidaDeGrupo, type SituacaoAdmin,
} from '@/lib/servicos/admin-grupos';

export type PessoaResumida = { id: string; apelido: string | null; nome: string | null };

export type LinhaDeGrupo = {
  id: string;
  nome: string;
  criadoEm: Date;
  status: 'aberto' | 'sorteado' | 'encerrado';
  situacao: SituacaoAdmin;
  pessoas: number;
  criancas: number;
  kids: boolean;
  organizadores: PessoaResumida[];
};

type LinhaBruta = {
  id: string; nome: string; criado_em: Date; status: LinhaDeGrupo['status']; bloqueado: boolean; suspenso: boolean;
  total_membros: number; criancas: number; kids: boolean;
  organizadores: { id: string; apelido: string | null; nome: string | null }[] | null;
};

const paraLinha = (l: LinhaBruta): LinhaDeGrupo => ({
  id: l.id,
  nome: l.nome,
  criadoEm: l.criado_em,
  status: l.status,
  situacao: l.bloqueado ? 'bloqueado' : l.suspenso ? 'suspenso' : 'normal',
  pessoas: l.total_membros,
  criancas: l.criancas,
  kids: l.kids,
  organizadores: l.organizadores ?? [],
});

/**
 * Quem organiza o grupo e, se for outra pessoa, quem organiza o Amigos Kids. Fragmento
 * reaproveitado pela lista e pela ficha.
 */
function colunasDoGrupo() {
  return sql`
    g.id, g.nome, g.criado_em, g.status, g.bloqueado_em is not null as bloqueado, g.suspenso_em is not null as suspenso,
    g.total_membros,
    coalesce(k.total_criancas, 0)::int as criancas, (k.grupo_id is not null) as kids,
    (select jsonb_agg(jsonb_build_object('id', p.id, 'apelido', p.apelido, 'nome', p.nome_completo) order by o.ordem)
       from (
         select distinct on (x.id) x.id, x.ordem from (
           select m.usuario_id as id, 0 as ordem from public.membros m where m.grupo_id = g.id and m.papel = 'organizador'
           union all
           select k.organizador_id, 1 where k.organizador_id is not null
         ) x order by x.id, x.ordem
       ) o join public.perfis p on p.id = o.id) as organizadores
  `;
}

/** A lista: mais novos primeiro, filtrada por estado, uma página por vez. */
export async function listarGrupos(filtro: FiltroDeGrupos, cursor: string | null): Promise<{ linhas: LinhaDeGrupo[]; proximo: string | null }> {
  const depois = decodificarCursorDeGrupos(cursor);
  const linhas = await sql<LinhaBruta[]>`
    select ${colunasDoGrupo()}
      from public.grupos g
      left join public.kids_rodas k on k.grupo_id = g.id
     where true
       ${filtro.estado === 'todos' ? sql`` : sql`and g.status = ${filtro.estado}`}
       ${filtro.situacao === 'bloqueado' ? sql`and g.bloqueado_em is not null`
         : filtro.situacao === 'suspenso' ? sql`and g.suspenso_em is not null and g.bloqueado_em is null`
         : filtro.situacao === 'normal' ? sql`and g.bloqueado_em is null and g.suspenso_em is null` : sql``}
       ${depois ? sql`and (g.criado_em, g.id) < (${depois.criadoEm}, ${depois.id})` : sql``}
     order by g.criado_em desc, g.id desc
     limit ${GRUPOS_POR_PAGINA + 1}
  `;
  const pagina = linhas.slice(0, GRUPOS_POR_PAGINA).map(paraLinha);
  const ultima = pagina.at(-1);
  return { linhas: pagina, proximo: linhas.length > GRUPOS_POR_PAGINA && ultima ? codificarCursorDeGrupos(ultima.criadoEm, ultima.id) : null };
}

export type FichaDoGrupo = LinhaDeGrupo & {
  limite: number;
  dataTroca: string | null;
  bloqueadoEm: Date | null;
  suspensoEm: Date | null;
  entrarPeloCelular: boolean;
  denunciasAbertas: number;
  denunciasTratadas: number;
};

/** A ficha pelo id. Null se o grupo não existe. */
export async function fichaDoGrupo(id: string): Promise<FichaDoGrupo | null> {
  const [l] = await sql<(LinhaBruta & {
    limite: number; data_troca: string | null; bloqueado_em: Date | null; suspenso_em: Date | null; entrar_pelo_celular: boolean;
    abertas: number; tratadas: number;
  })[]>`
    select ${colunasDoGrupo()}, g.limite, to_char(g.data_troca, 'YYYY-MM-DD') as data_troca, g.bloqueado_em, g.suspenso_em,
           g.entrar_pelo_celular,
           (select count(*)::int from public.denuncias d where d.grupo_id = g.id and d.status = 'aberta') as abertas,
           (select count(*)::int from public.denuncias d where d.grupo_id = g.id and d.status <> 'aberta') as tratadas
      from public.grupos g
      left join public.kids_rodas k on k.grupo_id = g.id
     where g.id = ${id}
  `;
  if (!l) return null;
  return {
    ...paraLinha(l),
    limite: l.limite,
    dataTroca: l.data_troca,
    bloqueadoEm: l.bloqueado_em,
    suspensoEm: l.suspenso_em,
    entrarPeloCelular: l.entrar_pelo_celular,
    denunciasAbertas: l.abertas,
    denunciasTratadas: l.tratadas,
  };
}

export type EventoDoGrupo = {
  id: number;
  tipo: string;
  criadoEm: Date;
  /** Null: ninguém (tarefa diária, denúncia) ou não se sabe. `existe` falso: conta apagada. */
  ator: (PessoaResumida & { existe: boolean }) | null;
  alvo: (PessoaResumida & { existe: boolean }) | null;
  detalhes: Record<string, unknown>;
};

type EventoBruto = {
  id: string; tipo: string; criado_em: Date; detalhes: Record<string, unknown>;
  ator_id: string | null; ator_apelido: string | null; ator_nome: string | null; ator_existe: boolean;
  alvo_id: string | null; alvo_apelido: string | null; alvo_nome: string | null; alvo_existe: boolean;
};

/** Os eventos do grupo, do mais novo para o mais antigo, com os filtros. Cursor: o último id. */
export async function listarEventosDoGrupo(
  grupoId: string,
  filtro: FiltroDeEventos,
  antesDe: number | null,
): Promise<{ eventos: EventoDoGrupo[]; proximo: number | null }> {
  const prefixos = prefixosDoFiltro(filtro.tipo);
  const linhas = await sql<EventoBruto[]>`
    select e.id, e.tipo, e.criado_em, e.detalhes,
           e.ator_id, pa.apelido as ator_apelido, pa.nome_completo as ator_nome, (pa.id is not null) as ator_existe,
           e.alvo_id, pb.apelido as alvo_apelido, pb.nome_completo as alvo_nome, (pb.id is not null) as alvo_existe
      from public.eventos_dos_grupos e
      left join public.perfis pa on pa.id = e.ator_id
      left join public.perfis pb on pb.id = e.alvo_id
     where e.grupo_id = ${grupoId}
       ${prefixos ? sql`and split_part(e.tipo, '.', 1) in ${sql(prefixos)}` : sql``}
       ${filtro.pessoa ? sql`and (e.ator_id = ${filtro.pessoa} or e.alvo_id = ${filtro.pessoa})` : sql``}
       ${filtro.de ? sql`and e.criado_em >= (${filtro.de}::date at time zone 'America/Sao_Paulo')` : sql``}
       ${filtro.ate ? sql`and e.criado_em < ((${filtro.ate}::date + 1) at time zone 'America/Sao_Paulo')` : sql``}
       ${antesDe ? sql`and e.id < ${antesDe}` : sql``}
     order by e.id desc
     limit ${EVENTOS_POR_PAGINA + 1}
  `;
  const eventos = linhas.slice(0, EVENTOS_POR_PAGINA).map((l): EventoDoGrupo => ({
    id: Number(l.id),
    tipo: l.tipo,
    criadoEm: l.criado_em,
    detalhes: l.detalhes ?? {},
    ator: l.ator_id ? { id: l.ator_id, apelido: l.ator_apelido, nome: l.ator_nome, existe: l.ator_existe } : null,
    alvo: l.alvo_id ? { id: l.alvo_id, apelido: l.alvo_apelido, nome: l.alvo_nome, existe: l.alvo_existe } : null,
  }));
  const ultimo = eventos.at(-1);
  return { eventos, proximo: linhas.length > EVENTOS_POR_PAGINA && ultimo ? ultimo.id : null };
}

/** Quem aparece na auditoria do grupo (fez ou sofreu algo), para o filtro por pessoa. */
export async function pessoasDaAuditoria(grupoId: string): Promise<PessoaResumida[]> {
  return sql<PessoaResumida[]>`
    select p.id, p.apelido, p.nome_completo as nome
      from public.perfis p
     where p.id in (
       select e.ator_id from public.eventos_dos_grupos e where e.grupo_id = ${grupoId} and e.ator_id is not null
       union
       select e.alvo_id from public.eventos_dos_grupos e where e.grupo_id = ${grupoId} and e.alvo_id is not null
     )
     order by p.apelido nulls last, p.id
     limit 500
  `;
}

const EFEITO: Record<MedidaDeGrupo, {
  acao: 'admin.grupo.bloquear' | 'admin.grupo.desbloquear' | 'admin.grupo.suspender' | 'admin.grupo.reativar';
  evento: string;
  aviso: 'grupo_bloqueado' | 'grupo_desbloqueado' | 'grupo_suspenso' | 'grupo_reativado';
}> = {
  bloquear: { acao: 'admin.grupo.bloquear', evento: 'admin.grupo_bloqueado', aviso: 'grupo_bloqueado' },
  desbloquear: { acao: 'admin.grupo.desbloquear', evento: 'admin.grupo_desbloqueado', aviso: 'grupo_desbloqueado' },
  suspender: { acao: 'admin.grupo.suspender', evento: 'admin.grupo_suspenso', aviso: 'grupo_suspenso' },
  reativar: { acao: 'admin.grupo.reativar', evento: 'admin.grupo_reativado', aviso: 'grupo_reativado' },
};

/**
 * Bloqueia, desbloqueia, suspende ou reativa, numa transação: a coluna do grupo, o evento na
 * auditoria do grupo (com o motivo), a linha na auditoria da administração e o aviso para
 * todos os membros. Medida que já está como pedido responde com a frase, sem gravar nada.
 */
export async function aplicarMedidaNoGrupo(adminId: string, grupoId: string, medida: MedidaDeGrupo, motivo: string | null): Promise<void> {
  const e = EFEITO[medida];
  await sql.begin(async (tx) => {
    const [g] = await tx<{ nome: string; bloqueado: boolean; suspenso: boolean }[]>`
      select nome, bloqueado_em is not null as bloqueado, suspenso_em is not null as suspenso
        from public.grupos where id = ${grupoId} for update
    `;
    if (!g) throw new ErroDeNegocio('Esse grupo não existe mais.');
    if (medida === 'bloquear' && g.bloqueado) throw new ErroDeNegocio('O grupo já está bloqueado.');
    if (medida === 'desbloquear' && !g.bloqueado) throw new ErroDeNegocio('O grupo não está bloqueado.');
    if (medida === 'suspender' && g.suspenso) throw new ErroDeNegocio('O grupo já está suspenso.');
    if (medida === 'reativar' && !g.suspenso) throw new ErroDeNegocio('O grupo não está suspenso.');
    if (medida === 'bloquear') await tx`update public.grupos set bloqueado_em = now() where id = ${grupoId}`;
    if (medida === 'desbloquear') await tx`update public.grupos set bloqueado_em = null where id = ${grupoId}`;
    if (medida === 'suspender') await tx`update public.grupos set suspenso_em = now() where id = ${grupoId}`;
    if (medida === 'reativar') await tx`update public.grupos set suspenso_em = null where id = ${grupoId}`;
    const detalhes = motivo ? { motivo } : {};
    await tx`select privado.registrar_evento_do_grupo(${grupoId}, ${e.evento}, ${adminId}, null, ${tx.json(detalhes)})`;
    await auditarAdmin(tx, { adminId, acao: e.acao, alvoTipo: 'grupo', alvoId: grupoId, motivo });
    const membros = await tx<{ usuario_id: string }[]>`select usuario_id from public.membros where grupo_id = ${grupoId}`;
    await criarAvisos(tx, membros.map((m) => ({ usuarioId: m.usuario_id, grupoId, tipo: e.aviso, dados: { grupo: g.nome } })));
  });
}

/** RN-201: abrir a ficha ou a auditoria de um grupo fica registrado. */
export async function registrarConsultaDoGrupo(adminId: string, grupoId: string, via: 'ficha' | 'auditoria'): Promise<void> {
  await auditarAdmin(null, { adminId, acao: 'admin.grupo.consultar', alvoTipo: 'grupo', alvoId: grupoId, motivo: null, detalhes: { via } });
}
