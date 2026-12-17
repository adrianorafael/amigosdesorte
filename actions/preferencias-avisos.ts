'use server';
/** "O que avisar" (spec 0006, RF-272): liga e desliga uma caixa, e salva na hora. */
import { revalidatePath } from 'next/cache';
import { exigirSessao } from '@/lib/acesso';
import { gravarEscolha } from '@/lib/dados/preferencias-avisos';
import { consumir, HORA } from '@/lib/limite';
import { ehCategoriaDeAviso, LINHAS_DE_AVISO } from '@/lib/preferencias-de-avisos';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

/**
 * Grava uma caixa de "O que avisar" para a pessoa da sessão. A outra caixa da mesma linha
 * não muda. Até 300 mudanças por hora.
 *
 * @param categoria uma das linhas de lib/preferencias-de-avisos.ts
 * @param canal `no_site` (o aviso no sino) ou `no_navegador` (a notificação)
 */
export async function salvarEscolhaDeAviso(categoria: string, canal: string, ligado: boolean): Promise<Resultado> {
  const sessao = await exigirSessao();
  if (!ehCategoriaDeAviso(categoria) || (canal !== 'no_site' && canal !== 'no_navegador') || typeof ligado !== 'boolean') {
    return { erro: ERRO_INESPERADO };
  }
  if (!(await consumir(`preferencia-aviso:${sessao.usuarioId}`, 300, HORA))) return { erro: ERRO_LIMITE };
  const linha = LINHAS_DE_AVISO.find((l) => l.chave === categoria)!;
  await gravarEscolha(sessao.usuarioId, categoria, canal, ligado, linha.padrao);
  revalidatePath(rota.avisosDaConta());
  return { ok: true };
}
