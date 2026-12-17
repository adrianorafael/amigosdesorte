/**
 * Amigos Kids (spec 0002, fatia 1): a roda kids do grupo, as crianças e os responsáveis.
 * Via 2, sempre filtrando pelo usuário da sessão; quem chama confere antes o acesso
 * (`exigirMembro`, `exigirKidsAtivo`, `exigirResponsavel`). Nenhum aviso, log ou linha de
 * auditoria guarda nome de criança (RN-69): a auditoria leva só o id.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';
import { marcarQuemFaz } from '@/lib/auditoria-do-grupo';
import type { StatusGrupo } from '@/lib/dados/grupos';
import { cancelarSorteioKidsAtivo } from '@/lib/dados/kids-sorteio';
import { quemAsMinhasCriancasTiraram } from '@/lib/dados/kids-segredo';
import {
  MAX_CRIANCAS_POR_GRUPO,
  MAX_PARES_KIDS,
  paresDeIrmaos,
  MAX_CRIANCAS_POR_RESPONSAVEL,
  VERSAO_ACEITE_KIDS,
  type UnidadeIdade,
} from '@/lib/servicos/kids';
import type { DadosCrianca } from '@/lib/esquemas/kids';

export type StatusKids = 'aberto' | 'sorteado';

export type Responsavel = { usuarioId: string; apelido: string };

export type Crianca = {
  id: string;
  nome: string;
  idadeValor: number;
  idadeUnidade: UnidadeIdade;
  responsaveis: Responsavel[];
  minha: boolean;
  /** Chave do desenho escolhido pelo responsável; null usa a inicial (spec 0005, RF-255). */
  avatar: string | null;
};

/** Contagem de crianças de cada grupo com o Amigos Kids ligado, para a página do grupo. */
export async function contarCriancas(grupoId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`select total_criancas as n from public.kids_rodas where grupo_id = ${grupoId}`;
  return l?.n ?? 0;
}

/**
 * Todas as crianças do grupo, com os responsáveis aceitos. Todo o grupo vê esta lista
 * (decisão do dono): só nome, idade e responsáveis. As minhas vêm primeiro.
 * Só chame depois de `exigirMembro` e `exigirKidsAtivo`.
 */
export async function listarCriancas(grupoId: string, usuarioId: string): Promise<Crianca[]> {
  const linhas = await sql<LinhaDaCrianca[]>`
    select c.id, c.nome, c.idade_valor, c.idade_unidade, c.avatar,
           (select json_agg(json_build_object('usuario_id', r.usuario_id, 'apelido', p.apelido) order by r.aceito_em, r.usuario_id)
              from public.kids_responsaveis r join public.perfis p on p.id = r.usuario_id
             where r.crianca_id = c.id and r.aceito_em is not null) as responsaveis,
           exists (select 1 from public.kids_responsaveis r
                    where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null) as minha
      from public.kids_criancas c
     where c.grupo_id = ${grupoId}
     order by minha desc, lower(c.nome), c.criado_em, c.id
  `;
  return linhas.map(paraCrianca);
}

type LinhaDaCrianca = {
  id: string; nome: string; idade_valor: number; idade_unidade: UnidadeIdade;
  responsaveis: { usuario_id: string; apelido: string | null }[] | null; minha: boolean; avatar: string | null;
};

function paraCrianca(l: LinhaDaCrianca): Crianca {
  return {
    id: l.id,
    nome: l.nome,
    idadeValor: l.idade_valor,
    idadeUnidade: l.idade_unidade,
    responsaveis: (l.responsaveis ?? []).map((r) => ({ usuarioId: r.usuario_id, apelido: r.apelido ?? 'Sem nome' })),
    minha: l.minha,
    avatar: l.avatar,
  };
}

/**
 * Uma criança do grupo, para o perfil dela (spec 0005, RF-252): os mesmos dados que a lista
 * mostra a todo o grupo. null se a criança não é deste grupo ou foi apagada.
 * Só chame depois de `exigirKidsAtivo`.
 */
export async function lerCrianca(grupoId: string, criancaId: string, usuarioId: string): Promise<Crianca | null> {
  const [l] = await sql<LinhaDaCrianca[]>`
    select c.id, c.nome, c.idade_valor, c.idade_unidade, c.avatar,
           (select json_agg(json_build_object('usuario_id', r.usuario_id, 'apelido', p.apelido) order by r.aceito_em, r.usuario_id)
              from public.kids_responsaveis r join public.perfis p on p.id = r.usuario_id
             where r.crianca_id = c.id and r.aceito_em is not null) as responsaveis,
           exists (select 1 from public.kids_responsaveis r
                    where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null) as minha
      from public.kids_criancas c
     where c.grupo_id = ${grupoId} and c.id = ${criancaId}
  `;
  return l ? paraCrianca(l) : null;
}

/**
 * RF-255: o responsável aceito troca o avatar da criança (uma chave já conferida contra a
 * lista, ou null para a inicial). Só a coluna `avatar`; com o grupo encerrado, recusa.
 */
export async function escolherAvatarDaCrianca(
  grupoId: string,
  criancaId: string,
  usuarioId: string,
  avatar: string | null,
): Promise<'ok' | 'encerrado' | 'nao_encontrada'> {
  return sql.begin(async (tx) => {
    await marcarQuemFaz(tx, usuarioId);
    const [g] = await tx<{ status: StatusGrupo }[]>`select status from public.grupos where id = ${grupoId}`;
    if (!g || g.status === 'encerrado') return 'encerrado' as const;
    const r = await tx`
      update public.kids_criancas c
         set avatar = ${avatar}
       where c.id = ${criancaId} and c.grupo_id = ${grupoId}
         and exists (select 1 from public.kids_responsaveis r
                      where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null)
      returning c.id
    `;
    return r.length ? ('ok' as const) : ('nao_encontrada' as const);
  });
}

/**
 * RN-46: liga o Amigos Kids. Só com o grupo aberto ou sorteado; avisa os outros membros.
 *
 * @returns 'ok' também quando já estava ligado (nada muda e ninguém é avisado de novo).
 */
export async function ligarKids(grupoId: string, usuarioId: string): Promise<'ok' | 'encerrado'> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ nome: string; status: StatusGrupo }[]>`
      select nome, status from public.grupos where id = ${grupoId} for update
    `;
    if (!g || g.status === 'encerrado') return 'encerrado' as const;
    const criada = await tx`
      insert into public.kids_rodas (grupo_id) values (${grupoId}) on conflict (grupo_id) do nothing returning grupo_id
    `;
    if (!criada.length) return 'ok' as const;
    const membros = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${grupoId} and usuario_id <> ${usuarioId}
    `;
    await criarAvisos(tx, membros.map((m) => ({ usuarioId: m.usuario_id, grupoId, tipo: 'kids_ligado' as const, dados: { grupo: g.nome } })));
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.ligar', ${grupoId})`;
    return 'ok' as const;
  });
}

/**
 * RN-47: desliga o Amigos Kids e apaga tudo o que é kids_* do grupo (cascata). Recusa com
 * o sorteio das crianças feito. Avisa os responsáveis.
 */
export async function desligarKids(grupoId: string, usuarioId: string): Promise<'ok' | 'sorteado'> {
  return sql.begin(async (tx) => {
    const [roda] = await tx<{ status: StatusKids }[]>`
      select status from public.kids_rodas where grupo_id = ${grupoId} for update
    `;
    if (!roda) return 'ok' as const;
    if (roda.status === 'sorteado') return 'sorteado' as const;
    const [g] = await tx<{ nome: string }[]>`select nome from public.grupos where id = ${grupoId}`;
    const responsaveis = await tx<{ usuario_id: string }[]>`
      select distinct usuario_id from public.kids_responsaveis
       where grupo_id = ${grupoId} and aceito_em is not null and usuario_id <> ${usuarioId}
    `;
    await tx`delete from public.kids_rodas where grupo_id = ${grupoId}`;
    await criarAvisos(tx, responsaveis.map((r) => ({ usuarioId: r.usuario_id, grupoId, tipo: 'kids_desligado' as const, dados: { grupo: g?.nome ?? null } })));
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.desligar', ${grupoId})`;
    return 'ok' as const;
  });
}

export type ResultadoCadastro =
  | { ok: true; criancaId: string }
  | { ok: false; motivo: 'desligado' | 'sorteado' | 'encerrado' | 'limite_pessoa' | 'limite_grupo' };

/**
 * RN-51 e RN-52: cadastra a criança e torna quem cadastrou o responsável aceito, com a
 * versão e a data do aceite. Limites conferidos com a roda travada (`FOR UPDATE`): dois
 * cadastros ao mesmo tempo não passam juntos do limite. O aceite já foi conferido pela ação.
 */
export async function cadastrarCrianca(grupoId: string, usuarioId: string, d: DadosCrianca): Promise<ResultadoCadastro> {
  return sql.begin(async (tx) => {
    const [roda] = await tx<{ status: StatusKids; total_criancas: number; grupo_status: StatusGrupo }[]>`
      select k.status, k.total_criancas, g.status as grupo_status
        from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
       where k.grupo_id = ${grupoId} for update of k
    `;
    if (!roda) return { ok: false, motivo: 'desligado' } as const;
    if (roda.grupo_status === 'encerrado') return { ok: false, motivo: 'encerrado' } as const;
    if (roda.status !== 'aberto') return { ok: false, motivo: 'sorteado' } as const;
    if (roda.total_criancas >= MAX_CRIANCAS_POR_GRUPO) return { ok: false, motivo: 'limite_grupo' } as const;
    const [minhas] = await tx<{ n: number }[]>`
      select count(*)::int as n from public.kids_responsaveis where grupo_id = ${grupoId} and usuario_id = ${usuarioId}
    `;
    if ((minhas?.n ?? 0) >= MAX_CRIANCAS_POR_RESPONSAVEL) return { ok: false, motivo: 'limite_pessoa' } as const;
    const [c] = await tx<{ id: string }[]>`
      insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, cadastrada_por, consentimento_versao, consentimento_em)
      values (${grupoId}, ${d.nome}, ${d.idadeValor}, ${d.idadeUnidade}, ${usuarioId}, ${VERSAO_ACEITE_KIDS}, now())
      returning id
    `;
    if (!c) throw new Error('crianca_nao_criada');
    await tx`
      insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em)
      values (${c.id}, ${usuarioId}, ${grupoId}, now())
    `;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.cadastrar', ${c.id})`;
    return { ok: true, criancaId: c.id } as const;
  });
}

/** RN-53: qualquer responsável aceito edita nome e idade, enquanto o grupo não encerra. */
export async function editarCrianca(grupoId: string, criancaId: string, usuarioId: string, d: DadosCrianca): Promise<'ok' | 'encerrado' | 'nao_encontrada'> {
  return sql.begin(async (tx) => {
    await marcarQuemFaz(tx, usuarioId);
    const [g] = await tx<{ status: StatusGrupo }[]>`select status from public.grupos where id = ${grupoId}`;
    if (!g || g.status === 'encerrado') return 'encerrado' as const;
    const r = await tx`
      update public.kids_criancas c
         set nome = ${d.nome}, idade_valor = ${d.idadeValor}, idade_unidade = ${d.idadeUnidade}
       where c.id = ${criancaId} and c.grupo_id = ${grupoId}
         and exists (select 1 from public.kids_responsaveis r
                      where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null)
      returning c.id
    `;
    return r.length ? ('ok' as const) : ('nao_encontrada' as const);
  });
}

/**
 * RN-53 e RN-48: tira a criança do Amigos Kids. Com o Amigos Kids aberto, qualquer
 * responsável aceito ou quem organiza o grupo (moderação). Com o sorteio das crianças feito
 * e o grupo aberto, só quem organiza o Amigos Kids ou o grupo, e isso desfaz o sorteio na
 * mesma transação, com aviso aos responsáveis. Com o grupo encerrado, o responsável apaga
 * os dados a qualquer momento, sem desfazer nada.
 */
export async function tirarCrianca(
  grupoId: string,
  criancaId: string,
  usuarioId: string,
  organizo: boolean,
): Promise<'ok' | 'sorteado' | 'nao_encontrada'> {
  return sql.begin(async (tx) => {
    await marcarQuemFaz(tx, usuarioId);
    const [roda] = await tx<{ status: StatusKids; grupo_status: StatusGrupo; nome: string }[]>`
      select k.status, g.status as grupo_status, g.nome
        from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
       where k.grupo_id = ${grupoId} for update of k
    `;
    if (!roda) return 'nao_encontrada' as const;
    const [c] = await tx<{ cuido: boolean }[]>`
      select exists (select 1 from public.kids_responsaveis r
                      where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null) as cuido
        from public.kids_criancas c where c.id = ${criancaId} and c.grupo_id = ${grupoId}
    `;
    if (!c) return 'nao_encontrada' as const;
    const encerrado = roda.grupo_status === 'encerrado';
    if (encerrado ? !c.cuido : !(c.cuido || organizo)) return 'nao_encontrada' as const;
    const outros = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.kids_responsaveis
       where crianca_id = ${criancaId} and aceito_em is not null and usuario_id <> ${usuarioId}
    `;
    if (!encerrado && roda.status === 'sorteado') {
      if (!organizo) return 'sorteado' as const;
      await cancelarSorteioKidsAtivo(tx, grupoId, 'crianca_saiu', true, outros.map((o) => o.usuario_id));
    }
    await tx`delete from public.kids_criancas where id = ${criancaId} and grupo_id = ${grupoId}`;
    // Quem organiza tirou a criança de outra família: os responsáveis dela são avisados, sem o nome.
    if (!encerrado && !c.cuido) {
      await criarAvisos(tx, outros.map((o) => ({ usuarioId: o.usuario_id, grupoId, tipo: 'kids_crianca_removida' as const, dados: { grupo: roda.nome } })));
    }
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${encerrado ? 'kids.apagar_dados' : 'kids.tirar'}, ${criancaId})`;
    return 'ok' as const;
  });
}

export type ParQueNaoSeTira = { id: number | null; a: { id: string; nome: string }; b: { id: string; nome: string }; mesmaCasa: boolean };

/**
 * RN-55 e RN-57: quem não se tira, visto por todo o grupo. Os irmãos (responsável aceito em
 * comum) entram com `mesmaCasa` e sem id, só com a chave "Irmãos podem se tirar" desligada;
 * os pares marcados por quem organiza vêm com o id. Só chame depois de `exigirKidsAtivo`.
 */
export async function listarQuemNaoSeTira(grupoId: string, irmaosPodemSeTirar: boolean): Promise<ParQueNaoSeTira[]> {
  const criancas = await sql<{ id: string; nome: string }[]>`select id, nome from public.kids_criancas where grupo_id = ${grupoId}`;
  const nome = new Map(criancas.map((c) => [c.id, c.nome]));
  const pares: ParQueNaoSeTira[] = [];
  if (!irmaosPodemSeTirar) {
    const vinculos = await sql<{ criancaId: string; usuarioId: string }[]>`
      select crianca_id as "criancaId", usuario_id as "usuarioId" from public.kids_responsaveis
       where grupo_id = ${grupoId} and aceito_em is not null
    `;
    for (const [a, b] of paresDeIrmaos(vinculos)) {
      pares.push({ id: null, a: { id: a, nome: nome.get(a) ?? '' }, b: { id: b, nome: nome.get(b) ?? '' }, mesmaCasa: true });
    }
  }
  const marcados = await sql<{ id: string; a: string; b: string }[]>`
    select id, crianca_a_id as a, crianca_b_id as b from public.kids_exclusoes where grupo_id = ${grupoId} order by id
  `;
  for (const m of marcados) {
    pares.push({ id: Number(m.id), a: { id: m.a, nome: nome.get(m.a) ?? '' }, b: { id: m.b, nome: nome.get(m.b) ?? '' }, mesmaCasa: false });
  }
  // Dentro do par, em ordem alfabética ("Alice e Theo").
  for (const p of pares) if (p.a.nome.localeCompare(p.b.nome, 'pt-BR') > 0) [p.a, p.b] = [p.b, p.a];
  const ordem = (p: ParQueNaoSeTira) => `${p.a.nome} ${p.b.nome}`.toLowerCase();
  return pares.sort((x, y) => (x.mesmaCasa === y.mesmaCasa ? ordem(x).localeCompare(ordem(y), 'pt-BR') : x.mesmaCasa ? -1 : 1));
}

/** Contagem para a organização: irmãos (com a chave desligada) e pares marcados. */
export async function contarQuemNaoSeTira(grupoId: string, irmaosPodemSeTirar: boolean): Promise<number> {
  return (await listarQuemNaoSeTira(grupoId, irmaosPodemSeTirar)).length;
}

/** RN-57: marca um par que não se tira. Só com o Amigos Kids aberto, até 50 pares. */
export async function salvarParKids(grupoId: string, a: string, b: string): Promise<'ok' | 'sorteado' | 'invalido' | 'limite'> {
  const [menor, maior] = a < b ? [a, b] : [b, a];
  return sql.begin(async (tx) => {
    const [roda] = await tx<{ status: StatusKids; grupo_status: StatusGrupo }[]>`
      select k.status, g.status as grupo_status from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
       where k.grupo_id = ${grupoId} for update of k
    `;
    if (!roda || roda.grupo_status === 'encerrado' || roda.status !== 'aberto') return 'sorteado' as const;
    const achadas = await tx`select 1 from public.kids_criancas where grupo_id = ${grupoId} and id in (${menor}, ${maior})`;
    if (achadas.length !== 2) return 'invalido' as const;
    const [n] = await tx<{ n: number }[]>`select count(*)::int as n from public.kids_exclusoes where grupo_id = ${grupoId}`;
    if ((n?.n ?? 0) >= MAX_PARES_KIDS) return 'limite' as const;
    await tx`
      insert into public.kids_exclusoes (grupo_id, crianca_a_id, crianca_b_id) values (${grupoId}, ${menor}, ${maior})
      on conflict do nothing
    `;
    return 'ok' as const;
  });
}

/** RN-57: tira um par marcado. Só com o Amigos Kids aberto. */
export async function apagarParKids(grupoId: string, id: number): Promise<'ok' | 'sorteado'> {
  return sql.begin(async (tx) => {
    const [roda] = await tx<{ status: StatusKids; grupo_status: StatusGrupo }[]>`
      select k.status, g.status as grupo_status from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
       where k.grupo_id = ${grupoId} for update of k
    `;
    if (!roda || roda.grupo_status === 'encerrado' || roda.status !== 'aberto') return 'sorteado' as const;
    await tx`delete from public.kids_exclusoes where id = ${id} and grupo_id = ${grupoId}`;
    return 'ok' as const;
  });
}

/** RN-55: quem organiza o grupo liga ou desliga "Irmãos podem se tirar", só com o Amigos Kids aberto. */
export async function mudarIrmaosKids(grupoId: string, usuarioId: string, ligar: boolean): Promise<'ok' | 'sorteado'> {
  return sql.begin(async (tx) => {
    const r = await tx`
      update public.kids_rodas k set irmaos_podem_se_tirar = ${ligar}
        from public.grupos g
       where k.grupo_id = ${grupoId} and g.id = k.grupo_id and k.status = 'aberto' and g.status <> 'encerrado'
      returning k.grupo_id
    `;
    if (!r.length) return 'sorteado' as const;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${ligar ? 'kids.irmaos_ligar' : 'kids.irmaos_desligar'}, ${grupoId})`;
    return 'ok' as const;
  });
}

/** Crianças de que a pessoa é a única responsável aceita: saem junto com a conta (RN-56). */
export async function criancasQueSaemComAConta(usuarioId: string): Promise<{ nome: string; grupo: string }[]> {
  return sql<{ nome: string; grupo: string }[]>`
    select c.nome, g.nome as grupo
      from public.kids_responsaveis r
      join public.kids_criancas c on c.id = r.crianca_id
      join public.grupos g on g.id = c.grupo_id
     where r.usuario_id = ${usuarioId} and r.aceito_em is not null
       and not exists (select 1 from public.kids_responsaveis o
                        where o.crianca_id = c.id and o.usuario_id <> ${usuarioId} and o.aceito_em is not null)
     order by g.nome, lower(c.nome)
  `;
}

/** RN-70: as crianças de que a pessoa é responsável, para a exportação de dados. */
export async function criancasParaExportar(usuarioId: string) {
  const linhas = await sql<{ id: string; grupo: string; nome: string; idade_valor: number; idade_unidade: UnidadeIdade; consentimento_versao: string; consentimento_em: Date; criado_em: Date }[]>`
    select c.id, g.nome as grupo, c.nome, c.idade_valor, c.idade_unidade, c.consentimento_versao, c.consentimento_em, c.criado_em
      from public.kids_responsaveis r
      join public.kids_criancas c on c.id = r.crianca_id
      join public.grupos g on g.id = c.grupo_id
     where r.usuario_id = ${usuarioId} and r.aceito_em is not null
     order by g.nome, lower(c.nome)
  `;
  const tiraram = await quemAsMinhasCriancasTiraram(usuarioId);
  return linhas.map((l) => ({
    grupo: l.grupo,
    nome: l.nome,
    idade: { valor: l.idade_valor, unidade: l.idade_unidade },
    cadastradaEm: l.criado_em,
    aceite: { versao: l.consentimento_versao, em: l.consentimento_em },
    tirouNoSorteioDasCriancas: tiraram.get(l.id) ?? null,
  }));
}
