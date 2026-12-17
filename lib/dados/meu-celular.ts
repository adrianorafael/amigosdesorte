/**
 * O celular da conta completa (spec 0004, RF-242 a RF-245): cadastrar, trocar e juntar com a
 * conta de convidado do mesmo número. Só o servidor chama, depois de conferir a sessão.
 */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';

/**
 * De quem é o número, visto pela conta que pede:
 * - `livre`: ninguém tem;
 * - `meu`: já é desta conta;
 * - `convidado`: é de uma conta de convidado (pode ser a mesma pessoa, RF-243);
 * - `outra-conta`: é de outra conta completa (RF-244, RN-244).
 */
export type DonoDoNumero = 'livre' | 'meu' | 'convidado' | 'outra-conta';

/** Classifica o número para a conta da sessão. */
export async function donoDoNumero(usuarioId: string, numero: string): Promise<DonoDoNumero> {
  const [c] = await sql<{ usuario_id: string; convidado: boolean }[]>`
    select c.usuario_id, p.conta_de_convidado as convidado
      from public.celulares c join public.perfis p on p.id = c.usuario_id
     where c.numero = ${numero}
  `;
  if (!c) return 'livre';
  if (c.usuario_id === usuarioId) return 'meu';
  return c.convidado ? 'convidado' : 'outra-conta';
}

/**
 * Grava ou troca o celular da conta completa, sem PIN. Na troca, o número antigo fica livre.
 *
 * @returns false se o número ganhou dono nesse meio tempo (o banco recusa número repetido)
 */
export async function gravarMeuCelular(usuarioId: string, numero: string, trocando: boolean): Promise<boolean> {
  try {
    await sql.begin(async (tx) => {
      await tx`
        insert into public.celulares (usuario_id, numero) values (${usuarioId}, ${numero})
        on conflict (usuario_id) do update set numero = excluded.numero, pin_hash = null, pin_erros = 0, bloqueado_ate = null
      `;
      await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${trocando ? 'celular.trocar' : 'celular.cadastrar'}, null)`;
    });
    return true;
  } catch (erro) {
    if ((erro as { code?: string }).code === '23505') return false;
    throw erro;
  }
}

/**
 * Spec 0006: o que a função do banco ainda não conhece passa aqui, na mesma transação. A
 * escolha dos avisos do destino vale; a da origem só entra onde o destino não escolheu.
 * Comentários, curtidas e marcações da origem passam ao destino (a repetida no mesmo post fica uma).
 */
async function moverDadosDaSpec0006(tx: Transacao, origem: string, destino: string): Promise<void> {
  await tx`
    insert into public.preferencias_avisos (usuario_id, categoria, no_site, no_navegador, atualizado_em)
    select ${destino}, categoria, no_site, no_navegador, atualizado_em from public.preferencias_avisos where usuario_id = ${origem}
    on conflict (usuario_id, categoria) do nothing
  `;
  await tx`update public.mural_comentarios set autor_id = ${destino} where autor_id = ${origem}`;
  await tx`
    delete from public.mural_curtidas o
     where o.usuario_id = ${origem}
       and exists (select 1 from public.mural_curtidas d where d.recado_id = o.recado_id and d.usuario_id = ${destino})
  `;
  await tx`update public.mural_curtidas set usuario_id = ${destino} where usuario_id = ${origem}`;
  await tx`
    delete from public.mural_mencoes o
     where o.usuario_id = ${origem}
       and exists (select 1 from public.mural_mencoes d
                    where d.recado_id = o.recado_id and d.comentario_id is not distinct from o.comentario_id and d.usuario_id = ${destino})
  `;
  await tx`update public.mural_mencoes set usuario_id = ${destino} where usuario_id = ${origem}`;
}

/**
 * RN-245: junta a conta de convidado (origem) na conta completa (destino), pela função do
 * banco, que move tudo numa transação. Só chame depois de conferir o PIN da origem.
 *
 * @returns null quando juntou, ou o nome do grupo em que as duas contas estão (RN-246)
 */
export async function juntarContaDeConvidado(origem: string, destino: string): Promise<string | null> {
  return sql.begin(async (tx) => {
    const [r] = await tx<{ conflito: string | null }[]>`select privado.juntar_contas(${origem}, ${destino}) as conflito`;
    if (r?.conflito) return r.conflito;
    await moverDadosDaSpec0006(tx, origem, destino);
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${destino}, 'conta.juntada', null)`;
    return null;
  });
}
