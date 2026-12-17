'use server';
/** Sortear, desfazer e sortear de novo. A resposta nunca contém pares. */
import { revalidatePath } from 'next/cache';
import { exigirOrganizador } from '@/lib/acesso';
import { recusaDeEscrita } from '@/lib/dados/medidas';
import { executarSorteio, desfazerSorteio as desfazerNoBanco, type ResultadoDoSorteio } from '@/lib/dados/sorteio';
import { consumir, DIA } from '@/lib/limite';
import { uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

function textoDoErro(r: Exclude<ResultadoDoSorteio, { ok: true }>): string {
  switch (r.erro) {
    case 'poucos_participantes':
      return 'Precisa de pelo menos 3 pessoas para sortear. Chame mais gente e tente de novo.';
    case 'opcoes_insuficientes':
      return `Com essas regras, ${r.apelido} só teria uma pessoa para tirar. Tire algum casal da lista ou chame mais gente.`;
    case 'inviavel':
      return 'Com essas regras não dá para fechar o sorteio. Tire algum casal da lista ou chame mais gente.';
    case 'estado':
      return 'O grupo mudou enquanto você olhava. Atualize a página e tente de novo.';
  }
}

async function sortear(dados: FormData, refazer: boolean): Promise<Resultado<{ numero: number }>> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId);
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  if (!(await consumir(`sorteio:${grupoId}`, 5, DIA))) {
    return { erro: 'Este grupo já foi sorteado 5 vezes nas últimas 24 horas. Espere até amanhã para sortear de novo.' };
  }
  let r: ResultadoDoSorteio;
  try {
    r = await executarSorteio(grupoId, sessao.usuarioId, refazer);
  } catch {
    return { erro: ERRO_INESPERADO };
  }
  if (!r.ok) return { erro: textoDoErro(r) };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  return { ok: true, dados: { numero: r.numero } };
}

/** Primeiro sorteio do grupo. */
export async function fazerSorteio(_: unknown, dados: FormData) {
  return sortear(dados, false);
}

/** Desfaz e sorteia na mesma transação. */
export async function sortearDeNovo(_: unknown, dados: FormData) {
  return sortear(dados, true);
}

/** Volta o grupo para aberto; o convite reabre. */
export async function desfazerSorteio(_: unknown, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId);
  if (!(await consumir(`desfazer:${grupoId}`, 10, DIA))) return { erro: ERRO_LIMITE };
  const ok = await desfazerNoBanco(grupoId, sessao.usuarioId);
  if (!ok) return { erro: 'Não há sorteio para desfazer.' };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  return { ok: true };
}
