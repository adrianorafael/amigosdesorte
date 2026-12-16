/** Converte um grupo do banco nos valores iniciais do formulário. */
import type { Grupo } from '@/lib/dados/grupos';
import type { ValoresGrupo } from '@/components/form-grupo';
import { rota } from '@/lib/rotas';

/**
 * @param comFoto false na cópia: a foto não é copiada, só a arte.
 */
export function valoresDoGrupo(g: Grupo, comFoto: boolean): ValoresGrupo {
  const temFoto = comFoto && g.capaTipo === 'foto' && !!g.capaCaminho;
  return {
    nome: g.nome,
    descricao: g.descricao,
    capaArte: g.capaArte,
    temFoto,
    fotoUrl: temFoto ? rota.capaDoGrupo(g.id) : null,
    limite: g.limite,
    dataTroca: g.dataTroca ?? '',
    valor: g.valorCentavos === null ? '' : (g.valorCentavos / 100).toFixed(2).replace('.', ','),
    local: g.localTroca ?? '',
    organizadorParticipa: g.organizadorParticipa,
    evitarParAnterior: g.evitarParAnterior,
  };
}

/** Troca o ano no nome ("Natal 2025" vira "Natal 2026"); sem ano, acrescenta o próximo. */
export function nomeComAnoNovo(nome: string, anoNovo: number): string {
  const trocado = nome.replace(/\b(19|20)\d{2}\b/, String(anoNovo));
  if (trocado !== nome) return trocado;
  const comAno = `${nome} ${anoNovo}`;
  return comAno.length <= 60 ? comAno : nome;
}

/** Ano do grupo copiado: o seguinte ao da troca, ou ao do nome; nunca antes do ano atual. */
export function anoDaCopia(nome: string, dataTroca: string | null, hoje: string): number {
  const atual = Number(hoje.slice(0, 4));
  const doNome = nome.match(/\b((?:19|20)\d{2})\b/)?.[1];
  const base = dataTroca ? Number(dataTroca.slice(0, 4)) : doNome ? Number(doNome) : atual - 1;
  return Math.max(base + 1, atual);
}
