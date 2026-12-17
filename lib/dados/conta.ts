/** Conta da pessoa: exclusão (RN-38) e exportação (RN-39). Tudo filtra pelo usuarioId da sessão. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { cancelarSorteioAtivo } from '@/lib/dados/sorteio';
import { desfazerKidsSeACriancaSair } from '@/lib/dados/kids-sorteio';
import { transferirOrganizacao, excluirGrupo } from '@/lib/dados/membresia';
import { mensagensQueEscrevi } from '@/lib/dados/mensagens-anonimas';
import { mensagensPrivadasQueEscrevi } from '@/lib/dados/mensagens-privadas';
import { criancasParaExportar } from '@/lib/dados/kids';
import { desejosDasCriancasParaExportar } from '@/lib/dados/kids-desejos';
import { apagarInscricoesDaPessoa, inscricoesParaExportar } from '@/lib/dados/inscricoes-push';

export type GrupoQueOrganizo = {
  id: string;
  nome: string;
  candidatos: { usuarioId: string; apelido: string }[];
};

/**
 * Grupos que a pessoa organiza, com quem pode assumir (do mais antigo para o mais novo).
 * A conta de convidado não assume (spec 0004, RF-239): sem candidato, o grupo é excluído.
 */
export async function gruposQueOrganizo(usuarioId: string): Promise<GrupoQueOrganizo[]> {
  const grupos = await sql<{ id: string; nome: string }[]>`
    select g.id, g.nome from public.grupos g
      join public.membros m on m.grupo_id = g.id
     where m.usuario_id = ${usuarioId} and m.papel = 'organizador'
     order by g.criado_em
  `;
  if (!grupos.length) return [];
  const outros = await sql<{ grupo_id: string; usuario_id: string; apelido: string | null }[]>`
    select m.grupo_id, m.usuario_id, p.apelido from public.membros m
      join public.perfis p on p.id = m.usuario_id
     where m.grupo_id in ${sql(grupos.map((g) => g.id))} and m.usuario_id <> ${usuarioId}
       and not p.conta_de_convidado
     order by m.entrou_em, m.id
  `;
  return grupos.map((g) => ({
    id: g.id,
    nome: g.nome,
    candidatos: outros.filter((o) => o.grupo_id === g.id).map((o) => ({ usuarioId: o.usuario_id, apelido: o.apelido ?? 'Sem nome' })),
  }));
}

/**
 * Passo 1 da RN-38, numa transação: transfere ou exclui os grupos organizados,
 * desfaz o sorteio ativo dos grupos em que a pessoa está no sorteio e tira a pessoa
 * de todos os grupos. Seguro de repetir.
 *
 * @param escolhas grupoId para o usuarioId de quem assume, ou 'excluir'.
 * @returns os caminhos das capas dos grupos excluídos, para apagar no Storage.
 */
export async function prepararExclusaoDaConta(usuarioId: string, escolhas: Map<string, string>): Promise<string[]> {
  return sql.begin(async (tx) => {
    const capas = await sairDeTodosOsGrupos(tx, usuarioId, escolhas);
    // Os avisos no navegador param já; a linha também sairia em cascata com o perfil.
    await apagarInscricoesDaPessoa(tx, usuarioId);
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'conta.excluir', ${usuarioId})`;
    return capas;
  });
}

/**
 * A saída dos grupos da RN-38, dentro de uma transação que já existe. Usada também pelo
 * banimento (spec 0003, RN-209), que desfaz o sorteio do mesmo jeito e sem dizer o motivo.
 *
 * @returns os caminhos das capas dos grupos excluídos, para apagar no Storage.
 */
export async function sairDeTodosOsGrupos(tx: Transacao, usuarioId: string, escolhas: Map<string, string>): Promise<string[]> {
  const capas: string[] = [];
  const minhas = await tx<{ grupo_id: string; papel: string }[]>`
    select grupo_id, papel from public.membros where usuario_id = ${usuarioId} order by grupo_id
  `;
  for (const m of minhas) {
    if (m.papel === 'organizador') {
      // A conta de convidado não recebe a organização (spec 0004, RF-239).
      const [primeiro] = await tx<{ usuario_id: string }[]>`
        select mm.usuario_id from public.membros mm join public.perfis p on p.id = mm.usuario_id
         where mm.grupo_id = ${m.grupo_id} and mm.usuario_id <> ${usuarioId} and not p.conta_de_convidado
         order by mm.entrou_em, mm.id limit 1
      `;
      const escolha = escolhas.get(m.grupo_id);
      if (!primeiro || escolha === 'excluir') {
        const capa = await excluirGrupo(tx, m.grupo_id, usuarioId);
        if (capa) capas.push(capa);
        continue;
      }
      const ok = escolha ? await transferirOrganizacao(tx, m.grupo_id, usuarioId, escolha) : false;
      if (!ok) await transferirOrganizacao(tx, m.grupo_id, usuarioId, primeiro.usuario_id);
    }
    const [g] = await tx<{ status: string }[]>`select status from public.grupos where id = ${m.grupo_id} for update`;
    if (g?.status === 'sorteado') {
      const [noSorteio] = await tx`
        select 1 from public.atribuicoes a join public.sorteios s on s.id = a.sorteio_id
         where s.grupo_id = ${m.grupo_id} and s.status = 'ativo' and a.quem_tira_id = ${usuarioId}
      `;
      if (noSorteio) await cancelarSorteioAtivo(tx, m.grupo_id, 'conta_excluida', true);
    }
    // RN-56: a criança de que só a pessoa cuidava sai junto; o sorteio das crianças é desfeito com aviso.
    await desfazerKidsSeACriancaSair(tx, m.grupo_id, usuarioId, 'conta_excluida');
    const apagados = await tx`delete from public.membros where grupo_id = ${m.grupo_id} and usuario_id = ${usuarioId} returning id`;
    if (apagados.length) {
      await tx`update public.grupos set total_membros = greatest(total_membros - 1, 0) where id = ${m.grupo_id}`;
    }
  }
  return capas;
}

/** RN-39. Nunca inclui quem tirou a pessoa. */
export async function exportarDados(usuarioId: string, email: string | null) {
  const [perfil] = await sql<{ nome_completo: string | null; apelido: string | null; termos_versao: string | null; termos_aceitos_em: Date | null; criado_em: Date; avatar: string | null }[]>`
    select nome_completo, apelido, avatar, termos_versao, termos_aceitos_em, criado_em from public.perfis where id = ${usuarioId}
  `;
  const grupos = await sql<{ id: string; nome: string; papel: string; entrou_em: Date; status: string; data_troca: string | null }[]>`
    select g.id, g.nome, m.papel, m.entrou_em, g.status, g.data_troca::text
      from public.membros m join public.grupos g on g.id = m.grupo_id
     where m.usuario_id = ${usuarioId} order by m.entrou_em
  `;
  const desejos = await sql<{ grupo_id: string; titulo: string; observacao: string | null; preco_centavos: number | null; link: string | null }[]>`
    select grupo_id, titulo, observacao, preco_centavos, link from public.desejos where usuario_id = ${usuarioId} order by grupo_id, ordem
  `;
  const recados = await sql<{ nome: string; texto: string; criado_em: Date }[]>`
    select g.nome, r.texto, r.criado_em from public.mural_recados r join public.grupos g on g.id = r.grupo_id
     where r.autor_id = ${usuarioId} order by r.criado_em
  `;
  const comentarios = await sql<{ nome: string; texto: string; criado_em: Date }[]>`
    select g.nome, c.texto, c.criado_em from public.mural_comentarios c join public.grupos g on g.id = c.grupo_id
     where c.autor_id = ${usuarioId} order by c.criado_em
  `;
  const tirei = await sql<{ grupo_id: string; apelido: string | null; nome_completo: string | null }[]>`
    select a.grupo_id, p.apelido, p.nome_completo from public.atribuicoes a
      join public.sorteios s on s.id = a.sorteio_id and s.status = 'ativo'
      join public.perfis p on p.id = a.quem_recebe_id
     where a.quem_tira_id = ${usuarioId}
  `;
  const [celular] = await sql<{ numero: string }[]>`select numero from public.celulares where usuario_id = ${usuarioId}`;
  return {
    geradoEm: new Date().toISOString(),
    cadastro: {
      email,
      celular: celular?.numero ?? null,
      nomeCompleto: perfil?.nome_completo ?? null,
      apelido: perfil?.apelido ?? null,
      avatar: perfil?.avatar ?? null,
      versaoDosTermosAceitos: perfil?.termos_versao ?? null,
      termosAceitosEm: perfil?.termos_aceitos_em ?? null,
      contaCriadaEm: perfil?.criado_em ?? null,
    },
    grupos: grupos.map((g) => {
      const t = tirei.find((x) => x.grupo_id === g.id);
      return {
        nome: g.nome,
        papel: g.papel,
        entrouEm: g.entrou_em,
        situacao: g.status,
        dataDaTroca: g.data_troca,
        quemVoceTirou: t ? { apelido: t.apelido, nomeCompleto: t.nome_completo } : null,
        listaDeDesejos: desejos
          .filter((d) => d.grupo_id === g.id)
          .map((d) => ({ titulo: d.titulo, observacao: d.observacao, precoEmReais: d.preco_centavos === null ? null : d.preco_centavos / 100, link: d.link })),
      };
    }),
    recadosNoMural: recados.map((r) => ({ grupo: r.nome, texto: r.texto, criadoEm: r.criado_em })),
    comentariosNoMural: comentarios.map((c) => ({ grupo: c.nome, texto: c.texto, criadoEm: c.criado_em })),
    mensagensAnonimasQueVoceEscreveu: await mensagensQueEscrevi(usuarioId),
    mensagensComNomeQueVoceEscreveu: await mensagensPrivadasQueEscrevi(usuarioId),
    criancasDeQueVoceCuidaNoAmigosKids: await criancasParaExportar(usuarioId),
    listasDeDesejosDasCriancas: await desejosDasCriancasParaExportar(usuarioId),
    aparelhosComAvisosNoNavegador: await inscricoesParaExportar(usuarioId),
  };
}
