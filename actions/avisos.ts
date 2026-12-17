'use server';
/** Lembrete da organizadora e leitura dos avisos. */
import { recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { revalidatePath } from 'next/cache';
import { exigirOrganizador, exigirSessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import { criarAvisos, listarAvisos, marcarTodosComoLidos } from '@/lib/dados/avisos';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { lerGrupo } from '@/lib/dados/grupos';
import { consumir, DIA } from '@/lib/limite';
import { hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

/** Lembrete dentro do site para quem está sem lista (RN, spec 2.8). 1 por grupo a cada 24 horas. */
export async function mandarLembrete(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: 'Este grupo já foi encerrado.' };
  if (!(await consumir(`lembrete:${grupoId}`, 1, DIA))) {
    return { erro: 'Você já mandou um lembrete nas últimas 24 horas. Tente de novo amanhã.' };
  }
  const dia = hojeEmSaoPaulo();
  await sql.begin(async (tx) => {
    const sem = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${grupoId} and participa_sorteio and total_desejos = 0
    `;
    await criarAvisos(tx, sem.map((m) => ({
      usuarioId: m.usuario_id, grupoId, tipo: 'lembrete_lista' as const, dados: { grupo: g.nome },
      chaveUnica: `lembrete-lista:${grupoId}:${m.usuario_id}:${dia}`,
    })));
  });
  return { ok: true };
}

export async function marcarAvisosComoLidos(): Promise<Resultado> {
  const sessao = await exigirSessao();
  await marcarTodosComoLidos(sessao.usuarioId);
  revalidatePath(rota.avisos());
  return { ok: true };
}

/** O que o balão de avisos do cabeçalho mostra de cada aviso. */
export type AvisoDoBalao = { id: number; texto: string; link: string | null; quando: string; novo: boolean };

/**
 * Os avisos mais recentes da pessoa da sessão, já em texto, para o balão do sino. Ao abrir o
 * balão os avisos contam como vistos: a lista volta com `novo` marcado e a leitura é gravada.
 */
export async function abrirAvisosDoBalao(): Promise<AvisoDoBalao[]> {
  const sessao = await exigirSessao();
  if (!(await consumir(`balao-avisos:${sessao.usuarioId}`, 120, 3600))) return [];
  const avisos = (await listarAvisos(sessao.usuarioId)).slice(0, 8);
  const fmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const lista = avisos.map((a) => {
    const t = textoDoAviso(a);
    return { id: a.id, texto: t.texto, link: t.link, quando: fmt.format(a.criadoEm), novo: !a.lido };
  });
  if (lista.some((a) => a.novo)) {
    await marcarTodosComoLidos(sessao.usuarioId);
    revalidatePath('/', 'layout');
  }
  return lista;
}
