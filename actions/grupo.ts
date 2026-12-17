'use server';
/** Criar, editar, copiar, trocar código e capa do grupo. */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirSessao, exigirOrganizador, ehUuid, ehContaDeConvidado, RECUSA_CONVIDADO } from '@/lib/acesso';
import { recusaDeEscrita, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { esquemaGrupo, lerFormularioGrupo } from '@/lib/esquemas/grupo';
import { criarGrupo as criarGrupoNoBanco, editarGrupo as editarNoBanco, contarOrganizando, lerGrupo, MAX_ORGANIZANDO, inserirCodigoNovo } from '@/lib/dados/grupos';
import { processarCapa } from '@/lib/capa';
import { trocarCapa, removerFoto } from '@/lib/dados/capas';
import { consumir, HORA, DIA } from '@/lib/limite';
import { sql } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';
import { auditar } from '@/lib/auditoria';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, errosPorCampo, type Resultado } from '@/lib/resultado';

/** Trata a foto, se veio; devolve o erro para a tela ou null. */
async function tratarFoto(grupoId: string, usuarioId: string, dados: FormData): Promise<string | null> {
  const tipo = String(dados.get('capaTipo') ?? 'arte');
  const arquivo = dados.get('foto');
  if (tipo === 'arte') {
    await removerFoto(grupoId);
    return null;
  }
  if (!(arquivo instanceof File) || arquivo.size === 0) return null; // mantém a foto atual
  if (!(await consumir(`capa:${usuarioId}`, 10, HORA))) return ERRO_LIMITE;
  const r = await processarCapa(arquivo);
  if (!r.ok) return r.erro;
  return (await trocarCapa(grupoId, r.webp)) ? null : 'Não conseguimos guardar a foto. O grupo ficou com a capa de arte.';
}

/**
 * Cria o grupo (RN-09). Com `origem`, é a cópia de um grupo encerrado (RN-36).
 */
export async function criarGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao();
  // Spec 0004, RF-239: a conta de convidado não cria grupo.
  if (await ehContaDeConvidado(sessao)) return { erro: RECUSA_CONVIDADO };
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  const origemId = String(dados.get('origem') ?? '');
  let origem: { grupoId: string; nome: string } | null = null;
  if (origemId) {
    if (!ehUuid(origemId)) return { erro: ERRO_INESPERADO };
    const { membro } = await exigirOrganizador(origemId, { escrita: true });
    const g = await lerGrupo(membro.grupoId);
    if (!g || g.status !== 'encerrado') return { erro: 'Só dá para copiar um grupo que já foi encerrado.' };
    origem = { grupoId: g.id, nome: g.nome };
  }
  const v = esquemaGrupo(3).safeParse(lerFormularioGrupo(dados));
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  if ((await contarOrganizando(sessao.usuarioId)) >= MAX_ORGANIZANDO) {
    return { erro: `Você já organiza ${MAX_ORGANIZANDO} grupos abertos. Encerre ou exclua algum para criar outro.` };
  }
  if (!(await consumir(`criar-grupo:${sessao.usuarioId}`, 5, DIA))) return { erro: ERRO_LIMITE };

  let id: string;
  try {
    id = await criarGrupoNoBanco(sessao.usuarioId, v.data, origem ? { grupoId: origem.grupoId } : null);
  } catch (e) {
    console.error('[criarGrupo]', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  const erroFoto = await tratarFoto(id, sessao.usuarioId, dados);
  if (origem) await avisarGrupoReaberto(origem.grupoId, id, v.data.nome, sessao.usuarioId);
  if (erroFoto) console.warn('[criarGrupo] foto recusada');
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupo(id));
}

/** RN-36: quem estava no grupo antigo recebe o aviso para entrar no novo. */
async function avisarGrupoReaberto(origemId: string, novoId: string, nome: string, organizadoraId: string) {
  await sql.begin(async (tx) => {
    const [c] = await tx<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${novoId} and revogado_em is null`;
    const membros = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${origemId} and usuario_id <> ${organizadoraId}
    `;
    await criarAvisos(
      tx,
      membros.map((m) => ({
        usuarioId: m.usuario_id,
        grupoId: null,
        tipo: 'grupo_reaberto' as const,
        dados: { grupo: nome, codigo: c?.codigo ?? null },
        chaveUnica: `reaberto:${novoId}:${m.usuario_id}`,
      })),
    );
  });
}

export async function editarGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = String(dados.get('grupoId') ?? '');
  if (!ehUuid(grupoId)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const g = await lerGrupo(grupoId);
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  if (!g) return { erro: ERRO_INESPERADO };
  const v = esquemaGrupo(Math.max(3, g.totalMembros)).safeParse(lerFormularioGrupo(dados));
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  const r = await editarNoBanco(grupoId, sessao.usuarioId, v.data);
  if (r === 'encerrado') return { erro: 'Este grupo já foi encerrado e não pode mais ser editado.' };
  if (r === 'limite') return { erro: 'O limite não pode ficar abaixo de quem já entrou.', campos: { limite: 'Limite abaixo de quem já entrou' } };
  const erroFoto = await tratarFoto(grupoId, sessao.usuarioId, dados);
  if (erroFoto) return { erro: `Os dados foram salvos, mas a capa não. ${erroFoto}` };
  revalidatePath(rota.grupo(grupoId));
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupo(grupoId));
}

/** RN-16: revoga o código atual e cria outro. 5 por grupo por dia. */
export async function gerarCodigoNovo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = String(dados.get('grupoId') ?? '');
  if (!ehUuid(grupoId)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await consumir(`codigo-novo:${grupoId}`, 5, DIA))) return { erro: ERRO_LIMITE };
  await sql.begin(async (tx) => {
    await tx`update public.convites set revogado_em = now() where grupo_id = ${grupoId} and revogado_em is null`;
    await inserirCodigoNovo(tx, grupoId, sessao.usuarioId);
    await auditar(sessao.usuarioId, 'convite.novo_codigo', grupoId, tx);
  });
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.chamarATurma(grupoId));
  return { ok: true };
}
