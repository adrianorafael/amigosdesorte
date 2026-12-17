/** Escolha dos avisos de cada pessoa (spec 0006, RF-272, RN-262). Via 2, sempre pelo id da sessão. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import type { TipoAviso } from '@/lib/dados/avisos';
import { escolhaDoTipo, type CategoriaDeAviso, type Canal, type EscolhaDeAviso, type EscolhasDeAvisos } from '@/lib/preferencias-de-avisos';

type Consulta = typeof sql | Transacao;

/** As escolhas gravadas de várias pessoas de uma vez. Quem não tem linha fica com o padrão. */
export async function lerEscolhasDe(q: Consulta, usuarioIds: readonly string[]): Promise<Map<string, EscolhasDeAvisos>> {
  const mapa = new Map<string, EscolhasDeAvisos>();
  const ids = [...new Set(usuarioIds)];
  if (!ids.length) return mapa;
  const linhas = await q<{ usuario_id: string; categoria: CategoriaDeAviso; no_site: boolean; no_navegador: boolean }[]>`
    select usuario_id, categoria, no_site, no_navegador from public.preferencias_avisos where usuario_id in ${q(ids)}
  `;
  for (const l of linhas) {
    const e = mapa.get(l.usuario_id) ?? {};
    e[l.categoria] = { no_site: l.no_site, no_navegador: l.no_navegador };
    mapa.set(l.usuario_id, e);
  }
  return mapa;
}

/** As escolhas de uma pessoa, para a tela "O que avisar". */
export async function lerMinhasEscolhas(usuarioId: string): Promise<EscolhasDeAvisos> {
  return (await lerEscolhasDe(sql, [usuarioId])).get(usuarioId) ?? {};
}

/** O que vale para esta pessoa e este tipo de aviso (gravado ou padrão). */
export async function escolhaDaPessoa(usuarioId: string, tipo: TipoAviso): Promise<EscolhaDeAviso> {
  return escolhaDoTipo(tipo, await lerMinhasEscolhas(usuarioId));
}

/**
 * Liga ou desliga uma caixa. A linha nasce com o padrão da categoria na outra caixa, para
 * mexer numa não mudar a outra.
 */
export async function gravarEscolha(usuarioId: string, categoria: CategoriaDeAviso, canal: Canal, ligado: boolean, padrao: EscolhaDeAviso): Promise<void> {
  const noSite = canal === 'no_site' ? ligado : padrao.no_site;
  const noNavegador = canal === 'no_navegador' ? ligado : padrao.no_navegador;
  if (canal === 'no_site') {
    await sql`
      insert into public.preferencias_avisos (usuario_id, categoria, no_site, no_navegador)
      values (${usuarioId}, ${categoria}, ${noSite}, ${noNavegador})
      on conflict (usuario_id, categoria) do update set no_site = excluded.no_site, atualizado_em = now()
    `;
  } else {
    await sql`
      insert into public.preferencias_avisos (usuario_id, categoria, no_site, no_navegador)
      values (${usuarioId}, ${categoria}, ${noSite}, ${noNavegador})
      on conflict (usuario_id, categoria) do update set no_navegador = excluded.no_navegador, atualizado_em = now()
    `;
  }
}
