'use server';
/** Lembrete da organizadora e leitura dos avisos. */
import { revalidatePath } from 'next/cache';
import { exigirOrganizador, exigirSessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import { criarAvisos, marcarTodosComoLidos } from '@/lib/dados/avisos';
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
  await exigirOrganizador(grupoId);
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
