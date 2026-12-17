/**
 * Grupos: leitura para membros e gravações da organizadora. Via 2, sempre
 * filtrando pelo usuário da sessão (as ações conferem o papel antes).
 */
import 'server-only';
import { randomBytes } from 'node:crypto';
import { cache } from 'react';
import { sql, type Transacao } from '@/lib/db';
import { gerarCodigo } from '@/lib/servicos/codigo-convite';
import type { Arte } from '@/components/porta';
import type { DadosGrupo } from '@/lib/esquemas/grupo';
import type { SituacaoDoGrupo } from '@/lib/acesso';

export type StatusGrupo = 'aberto' | 'sorteado' | 'encerrado';

export type Grupo = {
  id: string;
  nome: string;
  descricao: string;
  capaTipo: 'arte' | 'foto';
  capaArte: Arte;
  capaCaminho: string | null;
  limite: number;
  totalMembros: number;
  dataTroca: string | null;
  valorCentavos: number | null;
  localTroca: string | null;
  organizadorParticipa: boolean;
  evitarParAnterior: boolean;
  grupoOrigemId: string | null;
  status: StatusGrupo;
  encerradoEm: Date | null;
  /** Spec 0004, RF-232. */
  entrarPeloCelular: boolean;
  /** Spec 0003, seção 16: bloqueado ou suspenso pela administração. */
  situacao: SituacaoDoGrupo;
  /** Ninguém grava nada: encerrado ou suspenso. A interface esconde os botões. */
  soLeitura: boolean;
};

type LinhaGrupo = {
  id: string; nome: string; descricao: string; capa_tipo: 'arte' | 'foto'; capa_arte: Arte; capa_caminho: string | null;
  limite: number; total_membros: number; data_troca: string | null; valor_centavos: number | null; local_troca: string | null;
  organizador_participa: boolean; evitar_par_anterior: boolean; grupo_origem_id: string | null; status: StatusGrupo; encerrado_em: Date | null;
  entrar_pelo_celular: boolean; bloqueado: boolean; suspenso: boolean;
};

const paraGrupo = (g: LinhaGrupo): Grupo => ({
  id: g.id, nome: g.nome, descricao: g.descricao, capaTipo: g.capa_tipo, capaArte: g.capa_arte, capaCaminho: g.capa_caminho,
  limite: g.limite, totalMembros: g.total_membros, dataTroca: g.data_troca, valorCentavos: g.valor_centavos,
  localTroca: g.local_troca, organizadorParticipa: g.organizador_participa, evitarParAnterior: g.evitar_par_anterior,
  grupoOrigemId: g.grupo_origem_id, status: g.status, encerradoEm: g.encerrado_em,
  entrarPeloCelular: g.entrar_pelo_celular,
  situacao: g.bloqueado ? 'bloqueado' : g.suspenso ? 'suspenso' : 'normal',
  soLeitura: g.status === 'encerrado' || g.bloqueado || g.suspenso,
});

/** Lê o grupo. Só chame depois de exigirMembro(id). */
export async function lerGrupo(id: string): Promise<Grupo | null> {
  const [g] = await sql<LinhaGrupo[]>`
    select id, nome, descricao, capa_tipo, capa_arte, capa_caminho, limite, total_membros,
           to_char(data_troca, 'YYYY-MM-DD') as data_troca, valor_centavos, local_troca,
           organizador_participa, evitar_par_anterior, grupo_origem_id, status, encerrado_em, entrar_pelo_celular,
           bloqueado_em is not null as bloqueado, suspenso_em is not null as suspenso
      from public.grupos where id = ${id}
  `;
  return g ? paraGrupo(g) : null;
}

/** Só o nome: a página de aviso do grupo bloqueado não lê mais nada dele. */
export async function nomeDoGrupo(id: string): Promise<string | null> {
  const [g] = await sql<{ nome: string }[]>`select nome from public.grupos where id = ${id}`;
  return g?.nome ?? null;
}

export type ItemMeusGrupos = {
  id: string;
  nome: string;
  capaArte: Arte;
  temFoto: boolean;
  status: StatusGrupo;
  totalMembros: number;
  limite: number;
  dataTroca: string | null;
  souOrganizador: boolean;
  participo: boolean;
  semLista: number;
  revelei: boolean | null;
  tirei: string | null;
  sorteadoEm: Date | null;
  /** Amigos Kids ligado no grupo (spec 0002). Nada mais do Amigos Kids sai daqui. */
  kids: boolean;
  /** Spec 0003, seção 16: o grupo bloqueado continua na lista, com selo e sem nada dele. */
  situacao: SituacaoDoGrupo;
};

/**
 * Grupos de quem está na sessão, na ordem de Meus grupos. Memorizado por requisição
 * (cache do React): o cabeçalho e a página de Meus grupos fazem uma consulta só.
 */
export const listarMeusGrupos = cache(async function listarMeusGrupos(usuarioId: string): Promise<ItemMeusGrupos[]> {
  const linhas = await sql<{
    id: string; nome: string; capa_arte: Arte; capa_tipo: string; capa_caminho: string | null; status: StatusGrupo;
    total_membros: number; limite: number; data_troca: string | null; papel: string; participa_sorteio: boolean;
    sem_lista: number; revelado_em: Date | null; tem_par: boolean; tirei: string | null; sorteado_em: Date | null;
    kids: boolean; bloqueado: boolean; suspenso: boolean;
  }[]>`
    select g.id, g.nome, g.capa_arte, g.capa_tipo, g.capa_caminho, g.status, g.total_membros, g.limite,
           to_char(g.data_troca, 'YYYY-MM-DD') as data_troca, m.papel, m.participa_sorteio,
           (select count(*)::int from public.membros x where x.grupo_id = g.id and x.participa_sorteio and x.total_desejos = 0) as sem_lista,
           a.revelado_em, (a.id is not null) as tem_par, s.criado_em as sorteado_em,
           case when g.status = 'encerrado' or a.revelado_em is not null then p.apelido end as tirei,
           exists (select 1 from public.kids_rodas k where k.grupo_id = g.id) as kids,
           g.bloqueado_em is not null as bloqueado, g.suspenso_em is not null as suspenso
      from public.membros m
      join public.grupos g on g.id = m.grupo_id
      left join lateral (
        select s.id, s.criado_em from public.sorteios s
         where s.grupo_id = g.id and s.status = 'ativo' limit 1
      ) s on true
      left join public.atribuicoes a on a.sorteio_id = s.id and a.quem_tira_id = ${usuarioId}
      left join public.perfis p on p.id = a.quem_recebe_id
     where m.usuario_id = ${usuarioId}
     order by g.status = 'encerrado', g.data_troca nulls last, g.criado_em desc
  `;
  return linhas.map((l) => ({
    id: l.id,
    nome: l.nome,
    capaArte: l.capa_arte,
    temFoto: l.capa_tipo === 'foto' && Boolean(l.capa_caminho),
    status: l.status,
    totalMembros: l.total_membros,
    limite: l.limite,
    dataTroca: l.data_troca,
    souOrganizador: l.papel === 'organizador',
    participo: l.participa_sorteio,
    semLista: l.sem_lista,
    revelei: l.tem_par ? Boolean(l.revelado_em) : null,
    tirei: l.tirei,
    sorteadoEm: l.sorteado_em,
    kids: l.kids,
    situacao: l.bloqueado ? 'bloqueado' : l.suspenso ? 'suspenso' : 'normal',
  }));
});

export const MAX_ORGANIZANDO = 10;

export async function contarOrganizando(usuarioId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.membros m join public.grupos g on g.id = m.grupo_id
     where m.usuario_id = ${usuarioId} and m.papel = 'organizador' and g.status <> 'encerrado'
  `;
  return l?.n ?? 0;
}

/** Cria um código novo e único, tentando de novo em colisão (RN-21). */
export async function inserirCodigoNovo(tx: Transacao, grupoId: string, usuarioId: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const codigo = gerarCodigo((n) => randomBytes(n));
    const r = await tx`
      insert into public.convites (grupo_id, codigo, criado_por) values (${grupoId}, ${codigo}, ${usuarioId})
      on conflict (codigo) do nothing returning id
    `;
    if (r.length) return codigo;
  }
  throw new Error('colisao_de_codigo');
}

/** RN-09: grupo aberto, organizadora como membro, código e total 1, numa transação. */
export async function criarGrupo(
  usuarioId: string,
  d: DadosGrupo,
  origem: { grupoId: string } | null,
): Promise<string> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ id: string }[]>`
      insert into public.grupos (nome, descricao, capa_tipo, capa_arte, limite, total_membros, data_troca,
                                 valor_centavos, local_troca, organizador_participa, evitar_par_anterior, grupo_origem_id)
      values (${d.nome}, ${d.descricao}, 'arte', ${d.capaArte}, ${d.limite}, 1, ${d.dataTroca},
              ${d.valor}, ${d.local}, ${d.organizadorParticipa}, ${origem ? d.evitarParAnterior : false}, ${origem?.grupoId ?? null})
      returning id
    `;
    if (!g) throw new Error('grupo_nao_criado');
    await tx`
      insert into public.membros (grupo_id, usuario_id, papel, participa_sorteio)
      values (${g.id}, ${usuarioId}, 'organizador', ${d.organizadorParticipa})
    `;
    await inserirCodigoNovo(tx, g.id, usuarioId);
    if (origem) {
      // RN-36: exclusões copiadas; valem quando as duas pessoas entrarem.
      await tx`
        insert into public.exclusoes (grupo_id, usuario_a_id, usuario_b_id)
        select ${g.id}, e.usuario_a_id, e.usuario_b_id from public.exclusoes e where e.grupo_id = ${origem.grupoId}
        on conflict do nothing
      `;
    }
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'grupo.criar', ${g.id})`;
    return g.id;
  });
}

/** RN-13. Com o grupo sorteado, "Eu também participo" e "Ninguém repete" ficam travados. */
export async function editarGrupo(grupoId: string, usuarioId: string, d: DadosGrupo): Promise<'ok' | 'encerrado' | 'limite'> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ status: StatusGrupo; total_membros: number; grupo_origem_id: string | null }[]>`
      select status, total_membros, grupo_origem_id from public.grupos where id = ${grupoId} for update
    `;
    if (!g || g.status === 'encerrado') return 'encerrado' as const;
    if (d.limite < Math.max(3, g.total_membros)) return 'limite' as const;
    const travado = g.status === 'sorteado';
    await tx`
      update public.grupos
         set nome = ${d.nome}, descricao = ${d.descricao}, capa_arte = ${d.capaArte}, limite = ${d.limite},
             data_troca = ${d.dataTroca}, valor_centavos = ${d.valor}, local_troca = ${d.local},
             organizador_participa = case when ${travado} then organizador_participa else ${d.organizadorParticipa} end,
             evitar_par_anterior = case when ${travado} or grupo_origem_id is null then evitar_par_anterior else ${d.evitarParAnterior} end
       where id = ${grupoId}
    `;
    if (!travado) {
      await tx`
        update public.membros set participa_sorteio = ${d.organizadorParticipa}
         where grupo_id = ${grupoId} and usuario_id = ${usuarioId} and papel = 'organizador'
      `;
    }
    return 'ok' as const;
  });
}
