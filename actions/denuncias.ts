'use server';
/** Denúncias (RF-028, RN-35) e a resolução pela administração (RF-070). */
import { revalidatePath } from 'next/cache';
import { lerSessao, exigirPapel, exigirSessao, exigirMembro } from '@/lib/acesso';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { textoDoDesejoParaDenuncia } from '@/lib/dados/segredo';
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
    insert into public.denuncias (tipo, grupo_id, alvo_id, alvo_texto, motivo, denunciante_id)
    values ('mensagem_anonima', ${grupoId}, ${id}, ${conteudo.slice(0, 500)}, ${texto(dados, 'motivo').trim().slice(0, 500)}, ${sessao.usuarioId})
  `;
  return { ok: true };
}

/**
 * Denuncia uma mensagem com nome recebida no grupo (adendo 1, RN-44, com a emenda da spec
 * 0003). Copia o texto e guarda quem escreveu em `denunciado_id`, que a administração só
 * abre pelo botão "Abrir a ficha de quem escreveu", com motivo. Quem recebeu nunca aparece.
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
    insert into public.denuncias (tipo, grupo_id, alvo_id, alvo_texto, motivo, denunciante_id, denunciado_id)
    values ('mensagem_privada', ${grupoId}, ${id}, ${conteudo.slice(0, 500)}, ${texto(dados, 'motivo').trim().slice(0, 500)}, ${sessao.usuarioId},
            (select remetente_id from public.mensagens_privadas where id = ${id} and grupo_id = ${grupoId}))
  `;
  return { ok: true };
}

/** Motivos do botão de denunciar (spec 0003, fatia 1b). */
const CATEGORIAS_DA_DENUNCIA = {
  ofensivo: 'Ofensivo',
  golpe_ou_spam: 'Golpe ou spam',
  dado_pessoal: 'Dado pessoal exposto',
  outro: 'Outro',
} as const;

function motivoDaDenuncia(dados: FormData): string {
  const c = texto(dados, 'categoria') as keyof typeof CATEGORIAS_DA_DENUNCIA;
  const rotulo = CATEGORIAS_DA_DENUNCIA[c] ?? null;
  const livre = texto(dados, 'motivo').trim();
  return [rotulo, livre].filter(Boolean).join(': ').slice(0, 500);
}

const TIPOS_DO_BOTAO = ['grupo', 'capa', 'recado', 'comentario', 'apelido', 'desejo', 'mensagem_anonima', 'mensagem_privada'] as const;
type TipoDoBotao = (typeof TIPOS_DO_BOTAO)[number];

/**
 * O botão de denunciar ao lado de tudo que pode ser denunciado (BotaoDenunciar). Quem é
 * denunciado nunca sabe quem denunciou. Post e comentário do mural copiam o texto. Denúncia de desejo não guarda quem denunciou nem de
 * quem é a lista (as duas pontas juntas seriam o par); denúncia de mensagem anônima nunca
 * guarda o autor. Mesma resposta neutra em todos os casos.
 */
export async function denunciarItem(estado: Resultado | null, dados: FormData): Promise<Resultado> {
  const tipo = texto(dados, 'tipo') as TipoDoBotao;
  if (!TIPOS_DO_BOTAO.includes(tipo)) return { erro: ERRO_INESPERADO };
  // Mantém compatível o motivo livre dos três fluxos antigos.
  const motivo = motivoDaDenuncia(dados);
  if (tipo === 'grupo' && texto(dados, 'codigo')) {
    dados.set('motivo', motivo);
    return denunciarGrupo(estado, dados);
  }
  if (tipo === 'mensagem_anonima' || tipo === 'mensagem_privada') {
    dados.set('motivo', motivo);
    return tipo === 'mensagem_anonima' ? denunciarMensagem(estado, dados) : denunciarMensagemPrivada(estado, dados);
  }
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const ip = await hashDoIp();
  if (!(await consumir(`denuncia:${ip}`, 5, HORA))) return { erro: ERRO_LIMITE };
  if (!(await consumir(`denuncia-usuario:${sessao.usuarioId}`, 10, HORA))) return { erro: ERRO_LIMITE };
  const id = Number(texto(dados, 'id'));
  if (tipo === 'grupo' || tipo === 'capa') {
    const [org] = await sql<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${grupoId} and papel = 'organizador' order by entrou_em limit 1
    `;
    await sql`
      insert into public.denuncias (tipo, grupo_id, motivo, denunciante_id, denunciado_id)
      values (${tipo}, ${grupoId}, ${motivo}, ${sessao.usuarioId}, ${org?.usuario_id ?? null})
    `;
    return { ok: true };
  }
  if (tipo === 'recado') {
    if (!Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
    const [r] = await sql<{ texto: string; autor_id: string | null }[]>`
      select texto, autor_id from public.mural_recados where id = ${id} and grupo_id = ${grupoId}
    `;
    if (!r) return { ok: true };
    await sql`
      insert into public.denuncias (tipo, grupo_id, alvo_id, alvo_texto, motivo, denunciante_id, denunciado_id)
      values ('recado', ${grupoId}, ${id}, ${r.texto.slice(0, 500)}, ${motivo}, ${sessao.usuarioId}, ${r.autor_id})
    `;
    return { ok: true };
  }
  if (tipo === 'comentario') {
    // Spec 0006, RF-265: como o post, copia o texto e guarda quem escreveu.
    if (!Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
    const [c] = await sql<{ texto: string; autor_id: string | null }[]>`
      select texto, autor_id from public.mural_comentarios where id = ${id} and grupo_id = ${grupoId}
    `;
    if (!c) return { ok: true };
    await sql`
      insert into public.denuncias (tipo, grupo_id, alvo_id, alvo_texto, motivo, denunciante_id, denunciado_id)
      values ('comentario', ${grupoId}, ${id}, ${c.texto.slice(0, 500)}, ${motivo}, ${sessao.usuarioId}, ${c.autor_id})
    `;
    return { ok: true };
  }
  if (tipo === 'apelido') {
    const alvo = uuidDe(dados, 'id');
    if (!alvo) return { erro: ERRO_INESPERADO };
    const [p] = await sql<{ apelido: string | null }[]>`
      select p.apelido from public.membros m join public.perfis p on p.id = m.usuario_id
       where m.grupo_id = ${grupoId} and m.usuario_id = ${alvo}
    `;
    if (!p) return { ok: true };
    await sql`
      insert into public.denuncias (tipo, grupo_id, alvo_texto, motivo, denunciante_id, denunciado_id)
      values ('apelido', ${grupoId}, ${(p.apelido ?? '').slice(0, 500)}, ${motivo}, ${sessao.usuarioId}, ${alvo})
    `;
    return { ok: true };
  }
  // desejo
  if (!Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
  const textoDoDesejo = await textoDoDesejoParaDenuncia(grupoId, id, sessao.usuarioId);
  if (!textoDoDesejo) return { ok: true };
  await sql`
    insert into public.denuncias (tipo, grupo_id, alvo_id, alvo_texto, motivo, denunciante_id, denunciado_id)
    values ('desejo', ${grupoId}, ${id}, ${textoDoDesejo}, ${motivo}, null, null)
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
  await auditarAdmin(null, {
    adminId: sessao.usuarioId, acao: `admin.denuncia.${acao as 'arquivar' | 'remover_capa' | 'excluir_grupo'}`,
    alvoTipo: 'denuncia', alvoId: String(id), motivo: null,
  });
  revalidatePath(rota.atendimentos(), 'layout');
  return { ok: true };
}
