'use server';
/**
 * Fale conosco (spec 0003, fatia 1b). Logado, quem escreve vem da sessão. Sem login, só
 * "Problema na minha conta" e "Meus dados (LGPD)", com e-mail de contato e limite estrito
 * por IP. O código de convite é opcional e nunca vira oráculo: código inexistente recebe a
 * mesma resposta, só sem o grupo ligado.
 */
import { lerSessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import { texto } from '@/lib/form';
import { consumir, hashDoIp, DIA, HORA } from '@/lib/limite';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { criarAtendimento } from '@/lib/dados/atendimentos';
import { esquemaAtendimento, type PedidoLgpd } from '@/lib/servicos/atendimentos';
import { errosPorCampo, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

export async function enviarAtendimento(_: Resultado<{ numero: number }> | null, dados: FormData): Promise<Resultado<{ numero: number }>> {
  const sessao = await lerSessao();
  const logado = Boolean(sessao);
  const v = esquemaAtendimento(logado).safeParse({
    assunto: texto(dados, 'assunto'),
    pedidoLgpd: texto(dados, 'pedidoLgpd'),
    texto: texto(dados, 'texto'),
    codigo: texto(dados, 'codigo'),
    email: texto(dados, 'email'),
  });
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  const ip = await hashDoIp();
  const cabe = sessao
    ? (await consumir(`atendimento:${sessao.usuarioId}`, 5, HORA)) && (await consumir(`atendimento-dia:${sessao.usuarioId}`, 20, DIA))
    : (await consumir(`atendimento-ip:${ip}`, 3, HORA)) && (await consumir(`atendimento-ip-dia:${ip}`, 10, DIA));
  if (!cabe) return { erro: ERRO_LIMITE };
  let grupoId: string | null = null;
  const codigo = v.data.codigo ? normalizarCodigo(v.data.codigo) : null;
  if (codigo && sessao) {
    const [c] = await sql<{ grupo_id: string }[]>`select grupo_id from public.convites where codigo = ${codigo} and revogado_em is null`;
    grupoId = c?.grupo_id ?? null;
  }
  const numero = await criarAtendimento({
    assunto: v.data.assunto,
    pedidoLgpd: v.data.assunto === 'lgpd' ? (v.data.pedidoLgpd as PedidoLgpd) : null,
    texto: v.data.texto,
    usuarioId: sessao?.usuarioId ?? null,
    emailContato: sessao ? null : v.data.email.toLowerCase(),
    grupoId,
  });
  return { ok: true, dados: { numero } };
}
