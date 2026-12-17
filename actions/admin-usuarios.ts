'use server';
/**
 * Administração: pessoas (spec 0003, RF-202, RF-203 e seção 15). Cada ação: exigirAdmin(),
 * entrada validada, limite da administração e efeito com auditoria na mesma transação.
 * E-mail e busca nunca entram na URL: chegam por ação e a lista anda por cursor.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirAdmin } from '@/lib/acesso';
import { ErroDeNegocio } from '@/lib/db';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { listarUsuarios, type CursorDaLista, type PessoaDaLista } from '@/lib/dados/admin/usuarios';
import { aplicarMedida, banir, conferirAlvo, desfazerMedida, encerrarSessoes } from '@/lib/dados/admin/medidas';
import {
  CATEGORIAS, ESTADOS_DA_CONTA, confirmouBanimento, motivoOuPadrao, prazoValido,
  type Categoria, type EstadoDaConta, PALAVRA_PARA_BANIR,
} from '@/lib/servicos/administracao';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

const MOTIVO_CURTO = 'O motivo é opcional; se escrever, use de 10 a 500 caracteres.';

const esquemaLista = z.object({
  estado: z.enum(Object.keys(ESTADOS_DA_CONTA) as [EstadoDaConta, ...EstadoDaConta[]]).nullable(),
  busca: z.string().max(80),
  cursor: z.object({ criadoEm: z.iso.datetime({ offset: true }), id: z.uuid() }).nullable(),
});

/**
 * Seção 15: uma página da lista de usuários, pelo filtro de estado, pela busca (nome,
 * apelido, e-mail ou celular da pessoa) e pelo cursor. Cada página fica na auditoria, sem a
 * busca (que pode ser um e-mail).
 */
export async function carregarUsuarios(filtro: unknown): Promise<Resultado<{ pessoas: PessoaDaLista[]; proximo: CursorDaLista | null }>> {
  const { sessao } = await exigirAdmin();
  const v = esquemaLista.safeParse(filtro);
  if (!v.success) return { erro: 'Confira a busca: use até 80 caracteres.' };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'lista'))) return { erro: ERRO_LIMITE_ADMIN };
  const r = await listarUsuarios(v.data);
  await auditarAdmin(null, {
    adminId: sessao.usuarioId, acao: 'admin.usuario.listar', alvoTipo: null, alvoId: null,
    motivo: 'Lista de usuários', detalhes: { status: v.data.estado ?? 'todos', total: r.pessoas.length, via: v.data.busca.trim() ? 'busca' : 'lista' },
  });
  return { ok: true, dados: r };
}

const TIPOS = ['restricao', 'suspensao', 'banimento', 'saida_forcada'] as const;

/**
 * RF-203 e seção 15: suspender (`restricao`), bloquear (`suspensao`), banir ou encerrar as
 * sessões. Motivo opcional; banir pede que se digite BANIR.
 */
export async function aplicarMedidaNaPessoa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const usuarioId = uuidDe(dados, 'usuarioId');
  const tipo = texto(dados, 'tipo') as (typeof TIPOS)[number];
  const categoria = texto(dados, 'categoria') as Categoria;
  const motivo = motivoOuPadrao(texto(dados, 'motivo'));
  const diasTexto = texto(dados, 'dias');
  const dias = diasTexto === 'sem-prazo' || diasTexto === '' ? null : Number(diasTexto);
  if (!usuarioId || !TIPOS.includes(tipo)) return { erro: ERRO_INESPERADO };
  if (!(categoria in CATEGORIAS)) return { erro: 'Escolha a categoria.', campos: { categoria: 'Escolha a categoria' } };
  if (!motivo) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if ((tipo === 'restricao' || tipo === 'suspensao') && !prazoValido(tipo, dias)) return { erro: 'Escolha o prazo.', campos: { dias: 'Escolha o prazo' } };
  if (tipo === 'banimento' && !confirmouBanimento(texto(dados, 'confirmacao'))) {
    return { erro: `Para banir, digite ${PALAVRA_PARA_BANIR} em letras maiúsculas.`, campos: { confirmacao: `Digite ${PALAVRA_PARA_BANIR}` } };
  }
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'medida'))) return { erro: ERRO_LIMITE_ADMIN };
  try {
    await conferirAlvo(sessao.usuarioId, usuarioId);
    if (tipo === 'banimento') {
      await banir(sessao.usuarioId, usuarioId, categoria, motivo);
    } else if (tipo === 'saida_forcada') {
      await encerrarSessoes(sessao.usuarioId, usuarioId, categoria, motivo);
    } else {
      await aplicarMedida({ adminId: sessao.usuarioId, usuarioId, tipo, dias, categoria, motivo });
    }
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    console.error('[admin] medida falhou', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.adminUsuario(usuarioId));
  return { ok: true };
}

/** Reativa (desfaz a suspensão) ou desbloqueia, com motivo opcional. Banimento não se desfaz. */
export async function desfazerMedidaDaPessoa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const usuarioId = uuidDe(dados, 'usuarioId');
  const sancaoId = Number(texto(dados, 'sancaoId'));
  const motivo = motivoOuPadrao(texto(dados, 'motivo'));
  if (!usuarioId || !Number.isSafeInteger(sancaoId)) return { erro: ERRO_INESPERADO };
  if (!motivo) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'medida'))) return { erro: ERRO_LIMITE_ADMIN };
  try {
    await desfazerMedida(sessao.usuarioId, usuarioId, sancaoId, motivo);
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    console.error('[admin] desfazer falhou', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.adminUsuario(usuarioId));
  return { ok: true };
}
