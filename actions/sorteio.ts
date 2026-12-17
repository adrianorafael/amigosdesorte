'use server';
/**
 * Sortear, desfazer e sortear de novo. A resposta nunca contém pares. No primeiro sorteio,
 * a caixa "Sortear as crianças do Amigos Kids junto" sorteia as crianças logo depois, fora
 * da transação dos adultos: se as crianças não fecharem, o sorteio dos adultos continua
 * valendo e as crianças ficam para sortear no Amigos Kids.
 */
import { revalidatePath } from 'next/cache';
import { exigirOrganizador, type Membro, type Sessao } from '@/lib/acesso';
import { lerRodaKids, papelNoKids } from '@/lib/acesso-kids';
import { sortearAsCriancas } from '@/lib/sortear-criancas';
import { texto } from '@/lib/form';
import { recusaDeEscrita, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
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

/** O que aconteceu com as crianças quando a caixa veio marcada. */
type KidsNoSorteio = { feito: true; numero: number } | { feito: false; aviso: string };

/**
 * Sorteia as crianças depois do sorteio dos adultos, com as mesmas regras e o mesmo limite
 * de "Sortear as crianças". Nunca derruba o sorteio dos adultos: qualquer falha vira aviso.
 */
async function sortearCriancasJunto(grupoId: string, sessao: Sessao, membro: Membro): Promise<KidsNoSorteio> {
  const ficou = (motivo: string): KidsNoSorteio => ({ feito: false, aviso: `O sorteio dos adultos foi feito, mas as crianças ficaram para sortear no Amigos Kids. ${motivo}`.trim() });
  try {
    const roda = await lerRodaKids(grupoId);
    if (!roda || !papelNoKids(sessao, membro, roda).organizoOKids) return ficou('Só quem organiza o Amigos Kids sorteia as crianças.');
    if (roda.status !== 'aberto') return ficou('O sorteio das crianças já tinha sido feito.');
    const r = await sortearAsCriancas(grupoId, sessao.usuarioId, false);
    return r.ok ? { feito: true, numero: r.dados.numero } : ficou(r.erro);
  } catch {
    return ficou('');
  }
}

async function sortear(dados: FormData, refazer: boolean): Promise<Resultado<{ numero: number; kids?: KidsNoSorteio }>> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao, membro } = await exigirOrganizador(grupoId, { escrita: true });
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
  const kids = !refazer && texto(dados, 'sortearKids') === 'sim' ? await sortearCriancasJunto(grupoId, sessao, membro) : undefined;
  return { ok: true, dados: { numero: r.numero, ...(kids ? { kids } : {}) } };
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
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await consumir(`desfazer:${grupoId}`, 10, DIA))) return { erro: ERRO_LIMITE };
  const ok = await desfazerNoBanco(grupoId, sessao.usuarioId);
  if (!ok) return { erro: 'Não há sorteio para desfazer.' };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  return { ok: true };
}
