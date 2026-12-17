/**
 * Inscrições de avisos no navegador (Web Push). Uma por aparelho. A tabela é fechada para
 * a API (sem grant para anon e authenticated): tudo passa por aqui, pela via 2, sempre
 * filtrando pelo usuarioId que veio da sessão.
 */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';

/** Máximo de aparelhos por pessoa. Ao passar, o mais antigo sai. */
export const MAXIMO_DE_INSCRICOES = 10;

export type DadosDaInscricao = { endpoint: string; p256dh: string; auth: string };
export type InscricaoParaEnvio = DadosDaInscricao & { id: number };

/**
 * Grava (ou atualiza) a inscrição deste aparelho para a pessoa. O endereço é único: se o
 * aparelho estava com outra conta, passa a ser desta.
 *
 * @returns o id da linha, para o cookie que a apaga quando a pessoa sai da conta.
 */
export async function salvarInscricao(usuarioId: string, d: DadosDaInscricao, navegador: string | null): Promise<number> {
  return sql.begin(async (tx) => {
    const [linha] = await tx<{ id: string }[]>`
      insert into public.inscricoes_push (usuario_id, endpoint, p256dh, auth, user_agent)
      values (${usuarioId}, ${d.endpoint}, ${d.p256dh}, ${d.auth}, ${navegador})
      on conflict (endpoint) do update
        set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth,
            user_agent = excluded.user_agent, criado_em = now(), ultimo_uso_em = null
      returning id
    `;
    await tx`
      delete from public.inscricoes_push
       where usuario_id = ${usuarioId}
         and id not in (
           select id from public.inscricoes_push where usuario_id = ${usuarioId}
            order by criado_em desc, id desc limit ${MAXIMO_DE_INSCRICOES}
         )
    `;
    return Number(linha!.id);
  });
}

/** Apaga a inscrição deste endereço, se for da pessoa. */
export async function removerInscricao(usuarioId: string, endpoint: string): Promise<void> {
  await sql`delete from public.inscricoes_push where usuario_id = ${usuarioId} and endpoint = ${endpoint}`;
}

/** Apaga pela id guardada no cookie do aparelho (na saída da conta). */
export async function removerInscricaoPorId(usuarioId: string, id: number): Promise<void> {
  await sql`delete from public.inscricoes_push where usuario_id = ${usuarioId} and id = ${id}`;
}

/** Este endereço está inscrito para a pessoa? */
export async function inscricaoAtiva(usuarioId: string, endpoint: string): Promise<boolean> {
  const [l] = await sql`select 1 from public.inscricoes_push where usuario_id = ${usuarioId} and endpoint = ${endpoint}`;
  return Boolean(l);
}

/** As inscrições para enviar um aviso à pessoa. Só o servidor de envio usa. */
export async function inscricoesParaEnvio(usuarioId: string): Promise<InscricaoParaEnvio[]> {
  const linhas = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }[]>`
    select id, endpoint, p256dh, auth from public.inscricoes_push
     where usuario_id = ${usuarioId} order by criado_em desc limit ${MAXIMO_DE_INSCRICOES}
  `;
  return linhas.map((l) => ({ id: Number(l.id), endpoint: l.endpoint, p256dh: l.p256dh, auth: l.auth }));
}

/** Marca o envio que deu certo. */
export async function marcarUso(id: number): Promise<void> {
  await sql`update public.inscricoes_push set ultimo_uso_em = now() where id = ${id}`;
}

/** O serviço de push disse que a inscrição não existe mais (404 ou 410): apaga. */
export async function apagarInscricaoVencida(id: number): Promise<void> {
  await sql`delete from public.inscricoes_push where id = ${id}`;
}

/** Na exclusão da conta (RN-38), dentro da transação: nenhum aviso sai depois disso. */
export async function apagarInscricoesDaPessoa(tx: Transacao, usuarioId: string): Promise<void> {
  await tx`delete from public.inscricoes_push where usuario_id = ${usuarioId}`;
}

/** Para a exportação de dados (RN-39): o aparelho e as datas, sem endereço nem chaves. */
export async function inscricoesParaExportar(usuarioId: string): Promise<{ navegador: string | null; ligadoEm: Date; ultimoAvisoEm: Date | null }[]> {
  const linhas = await sql<{ user_agent: string | null; criado_em: Date; ultimo_uso_em: Date | null }[]>`
    select user_agent, criado_em, ultimo_uso_em from public.inscricoes_push where usuario_id = ${usuarioId} order by criado_em
  `;
  return linhas.map((l) => ({ navegador: l.user_agent, ligadoEm: l.criado_em, ultimoAvisoEm: l.ultimo_uso_em }));
}
