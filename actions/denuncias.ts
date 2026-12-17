'use server';
/** Denúncias (RF-028, RN-35) e a resolução pela administração (RF-070). */
import { revalidatePath } from 'next/cache';
import { lerSessao, exigirPapel, exigirSessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { consumir, hashDoIp, HORA } from '@/lib/limite';
import { codigoErradoEstourou, registrarCodigoErrado } from '@/lib/fluxo-convite';
import { textoDaMensagemParaDenuncia } from '@/lib/dados/mensagens-anonimas';
import { textoDaMensagemPrivadaParaDenuncia } from '@/lib/dados/mensagens-privadas';
import { removerFoto, apagarArquivos } from '@/lib/dados/capas';
import { excluirGrupo } from '@/lib/dados/membresia';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

/**
 * Denuncia um grupo pela página do convite. Qualquer pessoa, 5 por hora por IP. Código
 * inexistente entra na conta de códigos errados e recebe a mesma resposta de sucesso, sem
 * gravar denúncia, para a ação não servir de oráculo de convites.
 */
export async function denunciarGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const codigo = normalizarCodigo(texto(dados, 'codigo'));
  if (!codigo) return { erro: ERRO_INESPERADO };
  const ip = await hashDoIp();
  if (!(await consumir(`denuncia:${ip}`, 5, HORA))) return { erro: ERRO_LIMITE };
  const motivo = texto(dados, 'motivo').trim().slice(0, 500);
  const sessao = await lerSessao();
  const usuarioId = sessao?.usuarioId ?? null;
  if (await codigoErradoEstourou(ip, usuarioId)) return { erro: ERRO_LIMITE };
  const [c] = await sql<{ grupo_id: string }[]>`select grupo_id from public.convites where codigo = ${codigo} and revogado_em is null`;
  if (!c) {
    await registrarCodigoErrado(ip, usuarioId);
    return { ok: true };
  }
  await sql`
    insert into public.denuncias (tipo, grupo_id, motivo, denunciante_id)
    values ('grupo', ${c.grupo_id}, ${motivo}, ${usuarioId})
  `;
  return { ok: true };
}

/** Denuncia uma mensagem anônima recebida. Copia só o texto; a autoria nunca é revelada. */
export async function denunciarMensagem(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao();
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  const ip = await hashDoIp();
  if (!(await consumir(`denuncia:${ip}`, 5, HORA))) return { erro: ERRO_LIMITE };
  const conteudo = await textoDaMensagemParaDenuncia(grupoId, id, sessao.usuarioId);
  if (!conteudo) return { erro: 'Só dá para denunciar uma mensagem que você recebeu.' };
  await sql`
    insert into public.denuncias (tipo, grupo_id, alvo_texto, motivo, denunciante_id)
    values ('mensagem_anonima', ${grupoId}, ${conteudo.slice(0, 500)}, ${texto(dados, 'motivo').trim().slice(0, 500)}, ${sessao.usuarioId})
  `;
  return { ok: true };
}

/**
 * Denuncia uma mensagem com nome recebida no grupo (adendo 1, RN-44). Copia só o texto:
 * nem quem escreveu nem quem recebeu chegam ao administrador.
 */
export async function denunciarMensagemPrivada(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao();
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  const ip = await hashDoIp();
  if (!(await consumir(`denuncia:${ip}`, 5, HORA))) return { erro: ERRO_LIMITE };
  const conteudo = await textoDaMensagemPrivadaParaDenuncia(grupoId, id, sessao.usuarioId);
  if (!conteudo) return { erro: 'Só dá para denunciar uma mensagem que você recebeu.' };
  await sql`
    insert into public.denuncias (tipo, grupo_id, alvo_texto, motivo, denunciante_id)
    values ('mensagem_privada', ${grupoId}, ${conteudo.slice(0, 500)}, ${texto(dados, 'motivo').trim().slice(0, 500)}, ${sessao.usuarioId})
  `;
  return { ok: true };
}

/** Administração: arquivar, remover a capa ou excluir o grupo denunciado. */
export async function resolverDenuncia(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirPapel('admin');
  const id = Number(texto(dados, 'id'));
  const acao = texto(dados, 'acao');
  if (!Number.isInteger(id) || !['arquivar', 'remover_capa', 'excluir_grupo'].includes(acao)) return { erro: ERRO_INESPERADO };
  const [d] = await sql<{ grupo_id: string | null }[]>`select grupo_id from public.denuncias where id = ${id}`;
  if (!d) return { erro: 'Denúncia não encontrada.' };
  if (acao === 'remover_capa' && d.grupo_id) await removerFoto(d.grupo_id);
  if (acao === 'excluir_grupo' && d.grupo_id) {
    const grupoId = d.grupo_id;
    const capa = await sql.begin((tx) => excluirGrupo(tx, grupoId, sessao.usuarioId));
    if (capa) await apagarArquivos([capa]);
  }
  await sql`
    update public.denuncias set status = ${acao === 'arquivar' ? 'arquivada' : 'resolvida'}, resolvida_por = ${sessao.usuarioId}, resolvida_em = now()
     where id = ${id}
  `;
  await sql`insert into public.auditoria (usuario_id, acao, alvo) values (${sessao.usuarioId}, ${'denuncia.' + acao}, ${String(id)})`;
  revalidatePath(rota.denuncias());
  return { ok: true };
}
