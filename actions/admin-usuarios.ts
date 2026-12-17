'use server';
/**
 * Administração: pessoas (spec 0003, RF-202, RF-203). Cada ação: exigirAdmin(), entrada
 * validada, limite da administração e efeito com auditoria na mesma transação.
 * E-mail nunca entra na URL: a consulta chega por formulário e redireciona pelo id.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { ErroDeNegocio } from '@/lib/db';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { acharPessoa } from '@/lib/dados/admin/usuarios';
import { aplicarMedida, banir, conferirAlvo, desfazerMedida, encerrarSessoes } from '@/lib/dados/admin/medidas';
import { CATEGORIAS, MOTIVOS_DE_CONSULTA, motivoValido, prazoValido, type Categoria } from '@/lib/servicos/administracao';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

const MOTIVO_CURTO = 'Escreva o motivo, com 10 a 500 caracteres.';

const esquemaConsulta = z.object({
  consulta: z.string().trim().min(1, 'Digite o e-mail exato ou o id.').max(254, 'Use até 254 caracteres.'),
  motivo: z.enum(Object.keys(MOTIVOS_DE_CONSULTA) as [keyof typeof MOTIVOS_DE_CONSULTA], { error: 'Escolha o motivo da consulta.' }),
  detalhe: z.string().trim().max(300, 'Use até 300 caracteres.'),
});

/** RN-202: e-mail exato ou id, com motivo. Toda consulta é auditada, achando ou não. */
export async function consultarPessoa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const v = esquemaConsulta.safeParse({ consulta: texto(dados, 'consulta'), motivo: texto(dados, 'motivo'), detalhe: texto(dados, 'detalhe') });
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message])) };
  const { consulta, motivo, detalhe } = v.data;
  const via = ehUuid(consulta.toLowerCase()) ? 'id' : consulta.includes('@') ? 'email' : null;
  if (!via) return { erro: 'Digite o e-mail exato ou o id da conta. Não buscamos por nome.', campos: { consulta: 'E-mail exato ou id' } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'consulta'))) return { erro: ERRO_LIMITE_ADMIN };
  const id = await acharPessoa(via === 'id' ? { id: consulta.toLowerCase() } : { email: consulta });
  await auditarAdmin(null, {
    adminId: sessao.usuarioId, acao: 'admin.usuario.consultar',
    alvoTipo: id ? 'usuario' : 'nao_encontrado', alvoId: id,
    motivo: detalhe ? `${MOTIVOS_DE_CONSULTA[motivo]}: ${detalhe}` : MOTIVOS_DE_CONSULTA[motivo],
    detalhes: { via },
  });
  if (!id) return { erro: via === 'email' ? 'Ninguém com esse e-mail.' : 'Ninguém com esse id.' };
  redirect(rota.adminUsuario(id));
}

const TIPOS = ['restricao', 'suspensao', 'banimento', 'saida_forcada'] as const;

/** RF-203: restringir, suspender, banir ou encerrar as sessões. */
export async function aplicarMedidaNaPessoa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const usuarioId = uuidDe(dados, 'usuarioId');
  const tipo = texto(dados, 'tipo') as (typeof TIPOS)[number];
  const categoria = texto(dados, 'categoria') as Categoria;
  const motivo = texto(dados, 'motivo').trim();
  const diasTexto = texto(dados, 'dias');
  const dias = diasTexto === 'sem-prazo' || diasTexto === '' ? null : Number(diasTexto);
  if (!usuarioId || !TIPOS.includes(tipo)) return { erro: ERRO_INESPERADO };
  if (!(categoria in CATEGORIAS)) return { erro: 'Escolha a categoria.', campos: { categoria: 'Escolha a categoria' } };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if ((tipo === 'restricao' || tipo === 'suspensao') && !prazoValido(tipo, dias)) return { erro: 'Escolha o prazo.', campos: { dias: 'Escolha o prazo' } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'medida'))) return { erro: ERRO_LIMITE_ADMIN };
  try {
    const alvo = await conferirAlvo(sessao.usuarioId, usuarioId);
    if (tipo === 'banimento') {
      // RN-205: confirmação forte, digitando o apelido.
      if (texto(dados, 'confirmacao').trim() !== (alvo.apelido ?? '').trim()) {
        return { erro: 'Para banir, digite o apelido da pessoa exatamente como aparece.', campos: { confirmacao: 'Digite o apelido' } };
      }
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

/** Desfaz uma restrição, suspensão ou banimento, com motivo. */
export async function desfazerMedidaDaPessoa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const usuarioId = uuidDe(dados, 'usuarioId');
  const sancaoId = Number(texto(dados, 'sancaoId'));
  const motivo = texto(dados, 'motivo').trim();
  if (!usuarioId || !Number.isSafeInteger(sancaoId)) return { erro: ERRO_INESPERADO };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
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
