/**
 * Entrada no grupo pelo convite (RN-12), numa transação pela via 2.
 * O usuarioId vem SEMPRE da sessão.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';

export type DesfechoEntrada =
  | { ok: true; grupoId: string; jaEra: boolean }
  | { ok: false; motivo: 'convite' | 'cheio' | 'sorteado' | 'encerrado' | 'muitos_grupos' };

export const MAX_GRUPOS_PARTICIPANDO = 30;

export async function entrarPeloCodigo(codigo: string, usuarioId: string): Promise<DesfechoEntrada> {
  return sql.begin(async (tx) => {
    const [conv] = await tx<{ grupo_id: string }[]>`
      select grupo_id from public.convites where codigo = ${codigo} and revogado_em is null
    `;
    if (!conv) return { ok: false, motivo: 'convite' } as const;
    const [g] = await tx<{ id: string; status: string; total_membros: number; limite: number; nome: string; parado: boolean }[]>`
      select id, status, total_membros, limite, nome, (bloqueado_em is not null or suspenso_em is not null) as parado
        from public.grupos where id = ${conv.grupo_id} for update
    `;
    if (!g) return { ok: false, motivo: 'convite' } as const;
    const [ja] = await tx`select 1 from public.membros where grupo_id = ${g.id} and usuario_id = ${usuarioId}`;
    if (ja) return { ok: true, grupoId: g.id, jaEra: true } as const;
    // Spec 0003, seção 16: grupo bloqueado ou suspenso não recebe ninguém (como convite trocado).
    if (g.parado) return { ok: false, motivo: 'convite' } as const;
    const [bloq] = await tx`select 1 from public.grupo_bloqueios where grupo_id = ${g.id} and usuario_id = ${usuarioId}`;
    // Bloqueio responde igual a grupo cheio: não revela o bloqueio (RN-10).
    if (bloq) return { ok: false, motivo: 'cheio' } as const;
    if (g.status === 'sorteado') return { ok: false, motivo: 'sorteado' } as const;
    if (g.status !== 'aberto') return { ok: false, motivo: 'encerrado' } as const;
    if (g.total_membros >= g.limite) return { ok: false, motivo: 'cheio' } as const;
    const [qtd] = await tx<{ n: number }[]>`
      select count(*)::int as n from public.membros m join public.grupos gg on gg.id = m.grupo_id
       where m.usuario_id = ${usuarioId} and gg.status <> 'encerrado'
    `;
    if ((qtd?.n ?? 0) >= MAX_GRUPOS_PARTICIPANDO) return { ok: false, motivo: 'muitos_grupos' } as const;

    const inseridos = await tx`
      insert into public.membros (grupo_id, usuario_id, papel)
      values (${g.id}, ${usuarioId}, 'participante')
      on conflict (grupo_id, usuario_id) do nothing returning id
    `;
    if (inseridos.length === 0) return { ok: true, grupoId: g.id, jaEra: true } as const;
    const total = g.total_membros + 1;
    await tx`update public.grupos set total_membros = ${total} where id = ${g.id}`;

    const [org] = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.membros where grupo_id = ${g.id} and papel = 'organizador'
    `;
    const [perfil] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${usuarioId}`;
    if (org) {
      await criarAvisos(tx, [
        { usuarioId: org.usuario_id, grupoId: g.id, tipo: 'membro_entrou', dados: { grupo: g.nome, apelido: perfil?.apelido ?? 'Alguém', de: usuarioId } },
        ...(total >= g.limite
          ? [{ usuarioId: org.usuario_id, grupoId: g.id, tipo: 'grupo_cheio' as const, dados: { grupo: g.nome }, chaveUnica: `cheio:${g.id}:${total}` }]
          : []),
      ]);
    }
    return { ok: true, grupoId: g.id, jaEra: false } as const;
  });
}

export const TEXTO_DA_RECUSA: Record<Exclude<DesfechoEntrada, { ok: true }>['motivo'], string> = {
  convite: 'Não achamos esse convite. Confira o código ou peça um novo a quem organiza.',
  cheio: 'Este grupo está cheio. Fale com quem organiza.',
  sorteado: 'O sorteio deste grupo já foi feito. Não dá mais para entrar.',
  encerrado: 'Este amigo secreto já aconteceu.',
  muitos_grupos: 'Você já está em 30 grupos deste fim de ano. Saia de algum para entrar em outro.',
};
