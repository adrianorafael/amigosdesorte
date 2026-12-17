/**
 * Mural como feed (spec 0006). Leitura e gravação pela via 2: toda consulta filtra pelo grupo
 * e pela pessoa que vieram da sessão (exigirMembro), nunca do formulário.
 */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { agendarPushDosAvisos, agendarPushSemAviso } from '@/lib/push';
import { criarAvisos, type Aviso, type TipoAviso } from '@/lib/dados/avisos';
import { linhaDoTipo } from '@/lib/preferencias-de-avisos';
import { ehUuid } from '@/lib/acesso';
import { idsMarcados, marcarNoTexto, MAXIMO_DE_MARCACOES, normalizarTexto, totalDeMarcacoes, type Marcacao } from '@/lib/texto-do-mural';

/*
 * Quem não é mais do grupo (saiu, foi removido, excluiu a conta) vira "Usuário desconhecido"
 * no mural, resolvido na leitura, sem apagar nem reescrever nada (spec 0001, RN-17a). O
 * autor só aparece se a participação ATUAL dele no grupo começou antes do que ele fez: quem
 * foi removido e voltou entra como pessoa nova, e o que fez antes continua sem nome. Nesses
 * casos a consulta não devolve nem o id, nem o apelido, nem o avatar.
 */

/** Posts por vez no feed (RF-257). */
export const POSTS_POR_VEZ = 20;

/** Quem aparece no mural: autor, quem curtiu, quem pode ser marcado. */
export type PessoaDoMural = { id: string; apelido: string; nome: string | null; avatar: string | null };

export type ComentarioDoMural = {
  id: number;
  /** null quando quem escreveu não é mais do grupo (ou excluiu a conta): "Usuário desconhecido". */
  autor: PessoaDoMural | null;
  texto: string;
  criadoEm: Date;
};

export type PostDoMural = {
  id: number;
  /** null quando quem escreveu não é mais do grupo (ou excluiu a conta): "Usuário desconhecido". */
  autor: PessoaDoMural | null;
  texto: string;
  criadoEm: Date;
  fixado: boolean;
  totalCurtidas: number;
  totalComentarios: number;
  euCurti: boolean;
  /** Os 2 comentários mais recentes, do mais antigo para o mais novo (RF-263). */
  ultimosComentarios: ComentarioDoMural[];
};

type LinhaDoComentario = {
  id: string | number; autor_id: string | null; apelido: string | null; nome_completo: string | null; avatar: string | null;
  texto: string; criado_em: Date | string;
};

type LinhaDoPost = {
  id: string; autor_id: string | null; apelido: string | null; nome_completo: string | null; avatar: string | null;
  texto: string; criado_em: Date; fixado_em: Date | null; total_curtidas: number; total_comentarios: number;
  eu_curti: boolean; ultimos: LinhaDoComentario[];
};

function pessoa(id: string | null, apelido: string | null, nome: string | null, avatar: string | null): PessoaDoMural | null {
  return id ? { id, apelido: apelido ?? 'Alguém', nome, avatar } : null;
}

function paraComentario(l: LinhaDoComentario): ComentarioDoMural {
  return { id: Number(l.id), autor: pessoa(l.autor_id, l.apelido, l.nome_completo, l.avatar), texto: l.texto, criadoEm: new Date(l.criado_em) };
}

function paraPost(l: LinhaDoPost): PostDoMural {
  return {
    id: Number(l.id),
    autor: pessoa(l.autor_id, l.apelido, l.nome_completo, l.avatar),
    texto: l.texto,
    criadoEm: l.criado_em,
    fixado: l.fixado_em !== null,
    totalCurtidas: l.total_curtidas,
    totalComentarios: l.total_comentarios,
    euCurti: l.eu_curti,
    ultimosComentarios: (l.ultimos ?? []).map(paraComentario),
  };
}

/** Junta o perfil do autor do post `r` só se ele ainda é do grupo desde antes do post. */
function autorAindaNoGrupo() {
  return sql`
    left join public.perfis p on p.id = r.autor_id
     and exists (select 1 from public.membros pm
                  where pm.grupo_id = r.grupo_id and pm.usuario_id = r.autor_id and pm.entrou_em <= r.criado_em)
  `;
}

/** O que cada post traz: autor, totais, se eu curti e os 2 últimos comentários. */
function colunasDoPost(eu: string) {
  return sql`
    r.id, p.id as autor_id, p.apelido, p.nome_completo, p.avatar, r.texto, r.criado_em, r.fixado_em,
    r.total_curtidas, r.total_comentarios,
    exists (select 1 from public.mural_curtidas k where k.recado_id = r.id and k.usuario_id = ${eu}) as eu_curti,
    (select coalesce(json_agg(u order by u.id), '[]'::json) from (
       select c.id, cp.id as autor_id, cp.apelido, cp.nome_completo, cp.avatar, c.texto, c.criado_em
         from public.mural_comentarios c
         left join public.perfis cp on cp.id = c.autor_id
          and exists (select 1 from public.membros cm
                       where cm.grupo_id = c.grupo_id and cm.usuario_id = c.autor_id and cm.entrou_em <= c.criado_em)
        where c.recado_id = r.id order by c.id desc limit 2) u) as ultimos
  `;
}

/**
 * Uma página do feed, do mais novo para o mais antigo, sem o post fixado (RF-257, RF-267).
 *
 * @param eu quem está vendo (para "eu curti")
 * @param antesDe id do último post já mostrado; sem ele, a primeira página
 * @returns `proximo`: o id para pedir a página seguinte, ou null no fim
 */
export async function listarPosts(grupoId: string, eu: string, antesDe: number | null = null): Promise<{ posts: PostDoMural[]; proximo: number | null }> {
  const linhas = await sql<LinhaDoPost[]>`
    select ${colunasDoPost(eu)}
      from public.mural_recados r ${autorAindaNoGrupo()}
     where r.grupo_id = ${grupoId} and r.fixado_em is null
       and (${antesDe}::bigint is null or r.id < ${antesDe}::bigint)
     order by r.id desc
     limit ${POSTS_POR_VEZ + 1}
  `;
  const posts = linhas.slice(0, POSTS_POR_VEZ).map(paraPost);
  return { posts, proximo: linhas.length > POSTS_POR_VEZ ? posts[posts.length - 1]!.id : null };
}

/** O post fixado do grupo, se há um (RF-267). */
export async function lerPostFixado(grupoId: string, eu: string): Promise<PostDoMural | null> {
  const [l] = await sql<LinhaDoPost[]>`
    select ${colunasDoPost(eu)}
      from public.mural_recados r ${autorAindaNoGrupo()}
     where r.grupo_id = ${grupoId} and r.fixado_em is not null
  `;
  return l ? paraPost(l) : null;
}

/** Todos os comentários de um post, do mais antigo para o mais novo (até 500). */
export async function listarComentarios(grupoId: string, recadoId: number): Promise<{ comentarios: ComentarioDoMural[]; total: number }> {
  const linhas = await sql<LinhaDoComentario[]>`
    select c.id, p.id as autor_id, p.apelido, p.nome_completo, p.avatar, c.texto, c.criado_em
      from public.mural_comentarios c
      left join public.perfis p on p.id = c.autor_id
       and exists (select 1 from public.membros m
                    where m.grupo_id = c.grupo_id and m.usuario_id = c.autor_id and m.entrou_em <= c.criado_em)
     where c.recado_id = ${recadoId} and c.grupo_id = ${grupoId}
     order by c.id
     limit 500
  `;
  const [t] = await sql<{ total: number }[]>`select total_comentarios as total from public.mural_recados where id = ${recadoId} and grupo_id = ${grupoId}`;
  return { comentarios: linhas.map(paraComentario), total: t?.total ?? 0 };
}

/**
 * Quem curtiu um post (RF-262), na ordem das curtidas (até 500). Quem não é mais do grupo
 * vem como null ("Usuário desconhecido"), sem id nem apelido.
 */
export async function quemCurtiu(grupoId: string, recadoId: number): Promise<(PessoaDoMural | null)[]> {
  const linhas = await sql<{ id: string | null; apelido: string | null; nome_completo: string | null; avatar: string | null }[]>`
    select p.id, p.apelido, p.nome_completo, p.avatar
      from public.mural_curtidas k
      left join public.perfis p on p.id = k.usuario_id
       and exists (select 1 from public.membros m
                    where m.grupo_id = k.grupo_id and m.usuario_id = k.usuario_id and m.entrou_em <= k.criado_em)
     where k.recado_id = ${recadoId} and k.grupo_id = ${grupoId}
     order by k.criado_em
     limit 500
  `;
  return linhas.map((l) => pessoa(l.id, l.apelido, l.nome_completo, l.avatar));
}

/** A pessoa já curtiu este post? */
export async function jaCurti(grupoId: string, recadoId: number, eu: string): Promise<boolean> {
  const [l] = await sql`select 1 from public.mural_curtidas where recado_id = ${recadoId} and grupo_id = ${grupoId} and usuario_id = ${eu}`;
  return Boolean(l);
}

/**
 * Liga ou desliga o coração (RF-262). Curtir avisa quem escreveu o post (RF-270), uma vez
 * só por pessoa e post, mesmo curtindo, descurtindo e curtindo de novo (RN-260).
 *
 * @returns o estado novo, ou null se o post não é deste grupo
 */
export async function alternarCurtida(grupoId: string, recadoId: number, eu: string): Promise<{ curtido: boolean; total: number } | null> {
  return sql.begin(async (tx) => {
    const [post] = await tx<{ autor_id: string | null; nome: string }[]>`
      select r.autor_id, g.nome from public.mural_recados r join public.grupos g on g.id = r.grupo_id
       where r.id = ${recadoId} and r.grupo_id = ${grupoId} for update of r
    `;
    if (!post) return null;
    const tirou = await tx`delete from public.mural_curtidas where recado_id = ${recadoId} and usuario_id = ${eu} returning 1`;
    const curtido = tirou.length === 0;
    if (curtido) {
      await tx`insert into public.mural_curtidas (recado_id, usuario_id, grupo_id) values (${recadoId}, ${eu}, ${grupoId})`;
      if (post.autor_id && post.autor_id !== eu) {
        const [p] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${eu}`;
        await criarAvisos(tx, [{
          usuarioId: post.autor_id, grupoId, tipo: 'mural_curtida', dados: { grupo: post.nome, apelido: p?.apelido ?? null, de: eu },
          chaveUnica: `mural-curtida:${recadoId}:${eu}`,
        }]);
      }
    }
    const [t] = await tx<{ total: number }[]>`select total_curtidas as total from public.mural_recados where id = ${recadoId}`;
    return { curtido, total: t?.total ?? 0 };
  });
}

/**
 * Grava um comentário e os avisos (RF-263, RF-270): quem escreveu o post recebe
 * `mural_comentario`, a não ser que tenha sido marcado no comentário (aí recebe a marcação);
 * quem foi marcado recebe `mural_mencao` (RF-269).
 *
 * @param marcados ids já conferidos como membros do grupo (RN-256)
 */
export async function gravarComentario(p: { grupoId: string; recadoId: number; autorId: string; texto: string; marcados: string[] }): Promise<'encerrado' | 'sem-post' | number> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ nome: string; status: string }[]>`select nome, status from public.grupos where id = ${p.grupoId} for share`;
    if (!g || g.status === 'encerrado') return 'encerrado';
    const [post] = await tx<{ autor_id: string | null }[]>`
      select autor_id from public.mural_recados where id = ${p.recadoId} and grupo_id = ${p.grupoId} for share
    `;
    if (!post) return 'sem-post';
    const [c] = await tx<{ id: string }[]>`
      insert into public.mural_comentarios (recado_id, grupo_id, autor_id, texto)
      values (${p.recadoId}, ${p.grupoId}, ${p.autorId}, ${p.texto}) returning id
    `;
    const comentarioId = Number(c!.id);
    await gravarMencoes(tx, { grupoId: p.grupoId, recadoId: p.recadoId, comentarioId, marcados: p.marcados });
    const [autor] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${p.autorId}`;
    const dados = { grupo: g.nome, apelido: autor?.apelido ?? null, de: p.autorId };
    const marcados = p.marcados.filter((id) => id !== p.autorId);
    const avisos: Aviso[] = marcados.map((id) => ({
      usuarioId: id, grupoId: p.grupoId, tipo: 'mural_mencao' as const, dados, chaveUnica: `mural-mencao-comentario:${comentarioId}:${id}`,
    }));
    if (post.autor_id && post.autor_id !== p.autorId && !marcados.includes(post.autor_id)) {
      avisos.push({ usuarioId: post.autor_id, grupoId: p.grupoId, tipo: 'mural_comentario', dados, chaveUnica: `mural-comentario:${comentarioId}` });
    }
    await criarAvisos(tx, avisos);
    return comentarioId;
  });
}

/**
 * Guarda quem foi marcado (`mural_mencoes`), só quem é membro do grupo na hora (RN-256).
 * Ninguém lê isso pela API; serve para o aviso e para o teste.
 */
async function gravarMencoes(tx: Transacao, p: { grupoId: string; recadoId: number; comentarioId: number | null; marcados: string[] }): Promise<void> {
  if (p.marcados.length === 0) return;
  await tx`
    insert into public.mural_mencoes (recado_id, comentario_id, grupo_id, usuario_id)
    select ${p.recadoId}, ${p.comentarioId}, ${p.grupoId}, m.usuario_id
      from public.membros m
     where m.grupo_id = ${p.grupoId} and m.usuario_id = any(${p.marcados}::uuid[])
    on conflict do nothing
  `;
}

/** Quem está no grupo agora, por apelido: para os links, o @ e "@Usuário desconhecido". */
export async function pessoasDoGrupo(grupoId: string): Promise<PessoaDoMural[]> {
  const linhas = await sql<{ id: string; apelido: string | null; nome_completo: string | null; avatar: string | null }[]>`
    select p.id, p.apelido, p.nome_completo, p.avatar
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId}
     order by lower(coalesce(p.apelido, '')), p.id
  `;
  return linhas.map((l) => ({ id: l.id, apelido: l.apelido ?? 'Alguém', nome: l.nome_completo, avatar: l.avatar }));
}

/** Os ids de quem está no grupo agora (RN-256). */
export async function idsDoGrupo(q: typeof sql | Transacao, grupoId: string): Promise<Set<string>> {
  const linhas = await q<{ usuario_id: string }[]>`select usuario_id from public.membros where grupo_id = ${grupoId}`;
  return new Set(linhas.map((l) => l.usuario_id));
}

/** As marcações que o editor mandou (o @ escolhido na lista), em JSON. Lixo vira lista vazia. */
function lerMarcacoes(json: string): Marcacao[] {
  try {
    const lista: unknown = JSON.parse(json || '[]');
    if (!Array.isArray(lista)) return [];
    return lista.slice(0, 50).flatMap((m: unknown) => {
      const { id, apelido } = (m ?? {}) as { id?: unknown; apelido?: unknown };
      return ehUuid(id) && typeof apelido === 'string' && apelido.length <= 24 ? [{ id, apelido }] : [];
    });
  } catch {
    return [];
  }
}

/**
 * Confere e prepara o texto de um post ou comentário: o tamanho do que a pessoa viu no campo,
 * "@Apelido" escolhido vira `@[id]` só para quem é do grupo agora, e `@[id]` de quem não é
 * vira texto (RN-256); no máximo 10 marcações.
 *
 * @param bruto o texto do campo
 * @param marcacoesJson as marcações do editor, em JSON
 * @returns o texto para gravar e quem foi marcado, ou a frase do erro
 */
export async function prepararTextoDoMural(grupoId: string, bruto: string, marcacoesJson: string, maximo: number): Promise<{ texto: string; marcados: string[] } | { erro: string }> {
  const visivel = normalizarTexto(bruto);
  if (visivel.length < 1) return { erro: 'Escreva alguma coisa antes de publicar.' };
  if (visivel.length > maximo) return { erro: `O texto passou de ${maximo.toLocaleString('pt-BR')} caracteres. Encurte um pouco.` };
  const membros = await idsDoGrupo(sql, grupoId);
  const gravar = marcarNoTexto(visivel, lerMarcacoes(marcacoesJson), membros);
  if (totalDeMarcacoes(gravar) > MAXIMO_DE_MARCACOES) return { erro: `Marque até ${MAXIMO_DE_MARCACOES} pessoas de cada vez.` };
  return { texto: gravar, marcados: idsMarcados(gravar) };
}

/**
 * Avisa os outros membros de um post novo (RF-268, RF-269, RN-260), numa inserção só, com
 * `insert ... select` (spec 0006, seção 6): quem foi marcado recebe `mural_mencao`, os demais
 * `mural_post`. A chave única é a mesma para os dois tipos, então ninguém recebe dois avisos
 * pelo mesmo post. Respeita "No site" e "No navegador" de cada pessoa (RN-262).
 */
async function avisarDoPost(tx: Transacao, p: { grupoId: string; recadoId: number; autorId: string; marcados: string[]; dados: Record<string, string | null> }): Promise<void> {
  const padraoPost = linhaDoTipo('mural_post')!.padrao;
  const padraoMencao = linhaDoTipo('mural_mencao')!.padrao;
  const linhas = await tx<{ id: string | null; usuario_id: string; tipo: TipoAviso; no_site: boolean; no_navegador: boolean; chave: string }[]>`
    with alvo as (
      select m.usuario_id,
             case when m.usuario_id = any(${p.marcados}::uuid[]) then 'mural_mencao' else 'mural_post' end as tipo,
             'mural:' || ${p.recadoId}::text || ':' || m.usuario_id::text as chave
        from public.membros m
       where m.grupo_id = ${p.grupoId} and m.usuario_id <> ${p.autorId}
    ), escolha as (
      select a.usuario_id, a.tipo, a.chave,
             coalesce(e.no_site, case when a.tipo = 'mural_mencao' then ${padraoMencao.no_site} else ${padraoPost.no_site} end) as no_site,
             coalesce(e.no_navegador, case when a.tipo = 'mural_mencao' then ${padraoMencao.no_navegador} else ${padraoPost.no_navegador} end) as no_navegador
        from alvo a
        left join public.preferencias_avisos e on e.usuario_id = a.usuario_id and e.categoria = a.tipo
    ), novos as (
      insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
      select usuario_id, ${p.grupoId}, tipo, ${tx.json(p.dados)}, chave from escolha where no_site
      on conflict (chave_unica) do nothing
      returning id, usuario_id
    )
    select n.id, e.usuario_id, e.tipo, e.no_site, e.no_navegador, e.chave
      from escolha e left join novos n on n.usuario_id = e.usuario_id
  `;
  agendarPushDosAvisos(linhas.filter((l) => l.id !== null && l.no_navegador).map((l) => Number(l.id)));
  agendarPushSemAviso(linhas.filter((l) => !l.no_site && l.no_navegador).map((l) => ({
    usuarioId: l.usuario_id, tipo: l.tipo, grupoId: p.grupoId, dados: p.dados, chaveUnica: l.chave,
  })));
}

/**
 * Grava o post e os avisos na mesma transação.
 *
 * @param marcados ids já conferidos como membros do grupo (RN-256)
 * @returns o id do post, ou 'encerrado' se o grupo foi encerrado no caminho (RN-259)
 */
export async function gravarPost(p: { grupoId: string; autorId: string; texto: string; marcados: string[] }): Promise<number | 'encerrado'> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ nome: string; status: string }[]>`select nome, status from public.grupos where id = ${p.grupoId} for share`;
    if (!g || g.status === 'encerrado') return 'encerrado';
    const [r] = await tx<{ id: string }[]>`
      insert into public.mural_recados (grupo_id, autor_id, texto) values (${p.grupoId}, ${p.autorId}, ${p.texto}) returning id
    `;
    const recadoId = Number(r!.id);
    await gravarMencoes(tx, { grupoId: p.grupoId, recadoId, comentarioId: null, marcados: p.marcados });
    const [autor] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${p.autorId}`;
    await avisarDoPost(tx, { grupoId: p.grupoId, recadoId, autorId: p.autorId, marcados: p.marcados, dados: { grupo: g.nome, apelido: autor?.apelido ?? null, de: p.autorId } });
    return recadoId;
  });
}

/**
 * Fixa um post no topo (RF-266): desafixa o anterior e avisa o grupo (RF-271), menos quem
 * fixou. Fixar o mesmo post de novo não avisa duas vezes a mesma pessoa.
 *
 * @returns false se o post não é deste grupo
 */
export async function fixarPost(grupoId: string, recadoId: number, quemFixou: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ nome: string }[]>`select nome from public.grupos where id = ${grupoId} for update`;
    if (!g) return false;
    const [alvo] = await tx<{ id: string }[]>`select id from public.mural_recados where id = ${recadoId} and grupo_id = ${grupoId}`;
    if (!alvo) return false;
    await tx`update public.mural_recados set fixado_em = null where grupo_id = ${grupoId} and fixado_em is not null and id <> ${recadoId}`;
    await tx`update public.mural_recados set fixado_em = now() where id = ${recadoId} and grupo_id = ${grupoId} and fixado_em is null`;
    const membros = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${grupoId} and usuario_id <> ${quemFixou}
    `;
    await criarAvisos(tx, membros.map((m) => ({
      usuarioId: m.usuario_id, grupoId, tipo: 'mural_fixado' as const, dados: { grupo: g.nome },
      chaveUnica: `mural-fixado:${recadoId}:${m.usuario_id}`,
    })));
    return true;
  });
}

/** Tira o post do topo (RF-266). */
export async function desafixarPost(grupoId: string, recadoId: number): Promise<void> {
  await sql`update public.mural_recados set fixado_em = null where id = ${recadoId} and grupo_id = ${grupoId}`;
}
