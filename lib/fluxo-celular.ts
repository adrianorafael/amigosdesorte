/** Partes das páginas de entrar pelo celular (spec 0004). Não são ações. */
import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { acessoAoConvite } from '@/lib/dados/convite-pagina';
import { grupoComEntradaPeloCelular, type GrupoDoCelular } from '@/lib/dados/entrada-pelo-celular';
import { lerCelularPendente } from '@/lib/sessao-pelo-celular';
import { lerSessao } from '@/lib/acesso';
import { rota } from '@/lib/rotas';

/**
 * Confere o código (com os limites da página do convite), a opção ligada e quem não está
 * logado. Sem a opção, 404: a rota não existe para esse grupo (RF-236). Logado, volta ao convite.
 */
export async function prepararTelaDoCelular(bruto: string): Promise<{ codigo: string; grupo: GrupoDoCelular } | 'limite'> {
  const codigo = normalizarCodigo(decodeURIComponent(bruto));
  if (!codigo) notFound();
  if (codigo !== bruto) redirect(rota.entrarPeloCelular(codigo));
  const acesso = await acessoAoConvite(codigo);
  if (acesso.estado === 'limite') return 'limite';
  if (acesso.estado === 'nao_achou') notFound();
  const grupo = await grupoComEntradaPeloCelular(codigo);
  if (!grupo) notFound();
  if (await lerSessao()) redirect(rota.convite(codigo));
  return { codigo, grupo };
}

/** O número guardado no passo 1; sem ele, volta ao passo 1. */
export async function exigirCelularPendente(codigo: string): Promise<string> {
  const numero = await lerCelularPendente(codigo);
  if (!numero) redirect(rota.entrarPeloCelular(codigo));
  return numero;
}
