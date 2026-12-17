'use server';
/** Lista de desejos, mural e casais que não se tiram. */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { exigirMembro, exigirOrganizador } from '@/lib/acesso';
import { recusaDeEscrita } from '@/lib/dados/medidas';
import { criarClienteServidor } from '@/lib/supabase/server';
import { sql } from '@/lib/db';
import { lerGrupo } from '@/lib/dados/grupos';
import { reaisParaCentavos } from '@/lib/esquemas/grupo';
import { completarLink } from '@/lib/mascaras';
import { consumir, MINUTO } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, errosPorCampo, type Resultado } from '@/lib/resultado';

const esquemaDesejo = z.object({
  titulo: z.string().trim().min(1, 'Escreva o que você quer ganhar.').max(80, 'Use até 80 caracteres.'),
  observacao: z.string().trim().max(200, 'Use até 200 caracteres.').transform((v) => v || null),
  preco: z.string().transform((v, ctx) => {
    const c = reaisParaCentavos(v);
    if (c === 'invalido' || (c !== null && c > 10000000)) {
      ctx.addIssue({ code: 'custom', message: 'Use só números, como 59,90.' });
      return z.NEVER;
    }
    return c;
  }),
  link: z
    .string()
    .trim()
    .max(500, 'O link é longo demais.')
    .refine((v) => v === '' || /^https:\/\/[^\s]+$/i.test(v), 'Use um link seguro, que comece com https://')
    .transform((v) => v || null),
});

/** Adiciona ou altera um desejo (RN-23). Pela via 1: a RLS confere a dona. */
export async function salvarDesejo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { membro } = await exigirMembro(grupoId);
  if (!membro.participaSorteio) return { erro: 'Quem só organiza não tem lista de desejos neste grupo.' };
  const v = esquemaDesejo.safeParse({
    titulo: texto(dados, 'titulo'),
    observacao: texto(dados, 'observacao'),
    preco: texto(dados, 'preco'),
    link: completarLink(texto(dados, 'link')),
  });
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  const supabase = await criarClienteServidor();
  const id = Number(texto(dados, 'id'));
  const linha = { titulo: v.data.titulo, observacao: v.data.observacao, preco_centavos: v.data.preco, link: v.data.link };
  const { error } = Number.isInteger(id) && id > 0
    ? await supabase.from('desejos').update(linha).eq('id', id).eq('grupo_id', grupoId)
    : await supabase.from('desejos').insert({ ...linha, grupo_id: grupoId, ordem: Date.now() % 2_000_000_000 });
  if (error) {
    if (error.message.includes('limite_desejos')) return { erro: 'Sua lista já tem 20 desejos. Apague algum para incluir outro.' };
    if (error.message.includes('grupo_encerrado')) return { erro: 'Este grupo já foi encerrado. A lista fica só para leitura.' };
    console.error('[salvarDesejo]', error.code);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.listaDeDesejos(grupoId));
  revalidatePath(rota.grupo(grupoId));
  return { ok: true };
}

export async function apagarDesejo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  await exigirMembro(grupoId);
  const g = await lerGrupo(grupoId);
  if (g?.status === 'encerrado') return { erro: 'Este grupo já foi encerrado. A lista fica só para leitura.' };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from('desejos').delete().eq('id', id).eq('grupo_id', grupoId);
  if (error) return { erro: ERRO_INESPERADO };
  revalidatePath(rota.listaDeDesejos(grupoId));
  revalidatePath(rota.grupo(grupoId));
  return { ok: true };
}

/** Sobe ou desce um item na lista. */
export async function reordenarDesejos(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  const direcao = texto(dados, 'direcao') === 'cima' ? -1 : 1;
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  await sql.begin(async (tx) => {
    const itens = await tx<{ id: string }[]>`
      select id from public.desejos where grupo_id = ${grupoId} and usuario_id = ${sessao.usuarioId} order by ordem, id for update
    `;
    const ids = itens.map((i) => Number(i.id));
    const pos = ids.indexOf(id);
    const alvo = pos + direcao;
    if (pos < 0 || alvo < 0 || alvo >= ids.length) return;
    [ids[pos], ids[alvo]] = [ids[alvo] as number, ids[pos] as number];
    for (let i = 0; i < ids.length; i++) {
      await tx`update public.desejos set ordem = ${i} where id = ${ids[i] as number} and usuario_id = ${sessao.usuarioId}`;
    }
  });
  revalidatePath(rota.listaDeDesejos(grupoId));
  return { ok: true };
}

/** Recado no mural (RN-24): texto puro, 1 a 500, 10 por minuto. */
export async function publicarRecado(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const recado = texto(dados, 'texto').trim();
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  if (recado.length < 1) return { erro: 'Escreva alguma coisa antes de enviar.' };
  if (recado.length > 500) return { erro: 'O recado passou de 500 caracteres. Encurte um pouco.' };
  const g = await lerGrupo(grupoId);
  if (g?.status === 'encerrado') return { erro: 'Este grupo já foi encerrado. O mural fica só para leitura.' };
  if (!(await consumir(`recado:${sessao.usuarioId}`, 10, MINUTO))) return { erro: ERRO_LIMITE };
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${sessao.usuarioId}, ${recado})`;
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/** Apaga o próprio recado; a organizadora apaga qualquer um (RLS também confere). */
export async function apagarRecado(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  await exigirMembro(grupoId);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from('mural_recados').delete().eq('id', id).eq('grupo_id', grupoId);
  if (error) return { erro: ERRO_INESPERADO };
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/** Marca um par que não se tira (RN-25): só a organizadora, grupo aberto, até 100. */
export async function salvarCasal(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const a = uuidDe(dados, 'pessoaA');
  const b = uuidDe(dados, 'pessoaB');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId);
  if (!a || !b) return { erro: 'Escolha as duas pessoas do casal.' };
  if (a === b) return { erro: 'Escolha duas pessoas diferentes.' };
  const [menor, maior] = a < b ? [a, b] : [b, a];
  const r = await sql.begin(async (tx) => {
    const [g] = await tx<{ status: string }[]>`select status from public.grupos where id = ${grupoId} for update`;
    if (g?.status !== 'aberto') return 'Depois do sorteio os casais ficam travados. Desfaça o sorteio para mudar.';
    const membros = await tx`select 1 from public.membros where grupo_id = ${grupoId} and usuario_id in (${menor}, ${maior})`;
    if (membros.length !== 2) return 'Essas pessoas não estão mais no grupo.';
    const [n] = await tx<{ n: number }[]>`select count(*)::int as n from public.exclusoes where grupo_id = ${grupoId}`;
    if ((n?.n ?? 0) >= 100) return 'O grupo já tem 100 pares marcados, o máximo.';
    await tx`insert into public.exclusoes (grupo_id, usuario_a_id, usuario_b_id) values (${grupoId}, ${menor}, ${maior}) on conflict do nothing`;
    return null;
  });
  if (r) return { erro: r };
  revalidatePath(rota.casais(grupoId));
  return { ok: true };
}

export async function apagarCasal(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id)) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId);
  const g = await lerGrupo(grupoId);
  if (g?.status !== 'aberto') return { erro: 'Depois do sorteio os casais ficam travados. Desfaça o sorteio para mudar.' };
  await sql`delete from public.exclusoes where id = ${id} and grupo_id = ${grupoId}`;
  revalidatePath(rota.casais(grupoId));
  return { ok: true };
}
