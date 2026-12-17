/** Participantes, desejos, mural e casais de um grupo. Só depois de exigirMembro. */
import 'server-only';
import { sql } from '@/lib/db';

export type Participante = {
  usuarioId: string;
  apelido: string;
  nomeCompleto: string;
  organizador: boolean;
  participa: boolean;
  listaPronta: boolean;
  /** Quantos desejos a lista tem. Todo o grupo vê o número, nunca os itens (RF-031). */
  totalDesejos: number;
  entrouEm: Date;
  /** Conta de convidado (spec 0004): não recebe a organização. */
  convidado: boolean;
  /** Chave do desenho escolhido; null usa as iniciais (spec 0005). */
  avatar: string | null;
};

type LinhaDoParticipante = {
  usuario_id: string; apelido: string | null; nome_completo: string | null; papel: string; participa_sorteio: boolean;
  total_desejos: number; entrou_em: Date; conta_de_convidado: boolean; avatar: string | null;
};

function paraParticipante(l: LinhaDoParticipante): Participante {
  return {
    usuarioId: l.usuario_id,
    apelido: l.apelido ?? 'Sem nome',
    nomeCompleto: l.nome_completo ?? '',
    organizador: l.papel === 'organizador',
    participa: l.participa_sorteio,
    listaPronta: l.total_desejos > 0,
    totalDesejos: l.total_desejos,
    entrouEm: l.entrou_em,
    convidado: l.conta_de_convidado,
    avatar: l.avatar,
  };
}

/** Turma do grupo: quem organiza primeiro, depois por apelido. Chame depois de `exigirMembro`. */
export async function listarParticipantes(grupoId: string): Promise<Participante[]> {
  const linhas = await sql<LinhaDoParticipante[]>`
    select m.usuario_id, p.apelido, p.nome_completo, m.papel, m.participa_sorteio, m.total_desejos, m.entrou_em, p.conta_de_convidado, p.avatar
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId}
     order by m.papel = 'organizador' desc, lower(p.apelido), m.entrou_em
  `;
  return linhas.map(paraParticipante);
}

/**
 * Uma pessoa do grupo, para o perfil na turma (spec 0005, RF-247). Só o que Turma já mostra.
 * Chame depois de `exigirMembro(grupoId)`: o id da URL é só o alvo.
 *
 * @returns null quando a pessoa não é membro deste grupo (saiu, foi removida, é de outro grupo
 * ou o id não existe): a página responde 404 do mesmo jeito em todos os casos (RN-254).
 */
export async function lerParticipante(grupoId: string, pessoaId: string): Promise<Participante | null> {
  const [l] = await sql<LinhaDoParticipante[]>`
    select m.usuario_id, p.apelido, p.nome_completo, m.papel, m.participa_sorteio, m.total_desejos, m.entrou_em, p.conta_de_convidado, p.avatar
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId} and m.usuario_id = ${pessoaId}
  `;
  return l ? paraParticipante(l) : null;
}

export type Desejo = { id: number; titulo: string; observacao: string | null; precoCentavos: number | null; link: string | null; ordem: number };

/** Lista da própria pessoa. */
export async function listarMeusDesejos(grupoId: string, usuarioId: string): Promise<Desejo[]> {
  const linhas = await sql<{ id: string; titulo: string; observacao: string | null; preco_centavos: number | null; link: string | null; ordem: number }[]>`
    select id, titulo, observacao, preco_centavos, link, ordem from public.desejos
     where grupo_id = ${grupoId} and usuario_id = ${usuarioId} order by ordem, id
  `;
  return linhas.map((l) => ({ id: Number(l.id), titulo: l.titulo, observacao: l.observacao, precoCentavos: l.preco_centavos, link: l.link, ordem: l.ordem }));
}

export type Recado = { id: number; autorId: string | null; apelido: string; nomeCompleto: string | null; avatar: string | null; texto: string; criadoEm: Date };

export const RECADOS_POR_PAGINA = 30;

export async function listarRecados(grupoId: string, pagina = 1): Promise<{ recados: Recado[]; temMais: boolean }> {
  const inicio = (Math.max(1, Math.min(200, pagina)) - 1) * RECADOS_POR_PAGINA;
  const linhas = await sql<{ id: string; autor_id: string | null; apelido: string | null; nome_completo: string | null; avatar: string | null; texto: string; criado_em: Date }[]>`
    select r.id, r.autor_id, p.apelido, p.nome_completo, p.avatar, r.texto, r.criado_em
      from public.mural_recados r left join public.perfis p on p.id = r.autor_id
     where r.grupo_id = ${grupoId}
     order by r.criado_em desc, r.id desc
     limit ${RECADOS_POR_PAGINA + 1} offset ${inicio}
  `;
  return {
    recados: linhas.slice(0, RECADOS_POR_PAGINA).map((l) => ({
      id: Number(l.id), autorId: l.autor_id, apelido: l.apelido ?? 'Alguém que saiu', nomeCompleto: l.nome_completo, avatar: l.avatar, texto: l.texto, criadoEm: l.criado_em,
    })),
    temMais: linhas.length > RECADOS_POR_PAGINA,
  };
}

export async function contarRecadosNovos(grupoId: string, usuarioId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.mural_recados r
      join public.membros m on m.grupo_id = r.grupo_id and m.usuario_id = ${usuarioId}
     where r.grupo_id = ${grupoId} and (m.mural_visto_em is null or r.criado_em > m.mural_visto_em)
       and r.autor_id is distinct from ${usuarioId}
  `;
  return l?.n ?? 0;
}

export async function marcarMuralVisto(grupoId: string, usuarioId: string): Promise<void> {
  await sql`update public.membros set mural_visto_em = now() where grupo_id = ${grupoId} and usuario_id = ${usuarioId}`;
}

export type Casal = { id: number; a: { id: string; apelido: string | null }; b: { id: string; apelido: string | null }; esperando: boolean };

/** Exclusões do grupo. "Esperando entrar" quando uma das pessoas ainda não está no grupo (grupo copiado). */
export async function listarCasais(grupoId: string): Promise<Casal[]> {
  const linhas = await sql<{ id: string; a: string; b: string; apelido_a: string | null; apelido_b: string | null; ma: boolean; mb: boolean }[]>`
    select e.id, e.usuario_a_id as a, e.usuario_b_id as b, pa.apelido as apelido_a, pb.apelido as apelido_b,
           exists (select 1 from public.membros m where m.grupo_id = e.grupo_id and m.usuario_id = e.usuario_a_id) as ma,
           exists (select 1 from public.membros m where m.grupo_id = e.grupo_id and m.usuario_id = e.usuario_b_id) as mb
      from public.exclusoes e
      join public.perfis pa on pa.id = e.usuario_a_id
      join public.perfis pb on pb.id = e.usuario_b_id
     where e.grupo_id = ${grupoId}
     order by e.id
  `;
  return linhas.map((l) => ({
    id: Number(l.id),
    // Quem ainda não entrou no grupo novo aparece sem nome: o grupo não vê dado de quem não é membro.
    a: { id: l.a, apelido: l.ma ? l.apelido_a : null },
    b: { id: l.b, apelido: l.mb ? l.apelido_b : null },
    esperando: !(l.ma && l.mb),
  }));
}

export type EstadoSorteio = { sorteioId: number; numero: number; criadoEm: Date } | null;

export async function sorteioAtivo(grupoId: string): Promise<EstadoSorteio> {
  const [s] = await sql<{ id: string; numero: number; criado_em: Date }[]>`
    select id, numero, criado_em from public.sorteios where grupo_id = ${grupoId} and status = 'ativo'
  `;
  return s ? { sorteioId: Number(s.id), numero: s.numero, criadoEm: s.criado_em } : null;
}

/** Se a pessoa já abriu a porta no sorteio ativo (sem revelar o par). */
export async function jaAbriuAPorta(sorteioId: number, usuarioId: string): Promise<boolean | null> {
  const [a] = await sql<{ revelado_em: Date | null }[]>`
    select revelado_em from public.atribuicoes where sorteio_id = ${sorteioId} and quem_tira_id = ${usuarioId}
  `;
  return a ? Boolean(a.revelado_em) : null;
}
