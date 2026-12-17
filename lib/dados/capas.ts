/**
 * Capas no Storage (bucket privado `capas`, pasta = id do grupo).
 * Escrita (envio e remoção) só pelo cliente admin, depois de a ação conferir
 * `exigirOrganizador` (ou o papel de administração). O bucket não tem política de
 * escrita para `authenticated`: assim ninguém sobe arquivo direto com a publishable key,
 * pulando o reprocessamento de `lib/capa.ts` (que tira EXIF e GPS e limita o tamanho).
 * Leitura de membro continua pela via 1 (política `capas_select_membro`).
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql } from '@/lib/db';
import { criarClienteServidor, criarClienteAdmin } from '@/lib/supabase/server';

const BUCKET = 'capas';

/**
 * Sobe a nova capa, troca no grupo e apaga a antiga. Se a troca falhar, apaga a nova.
 * Quem chama já conferiu `exigirOrganizador(grupoId)` e passou a foto por `processarCapa`.
 */
export async function trocarCapa(grupoId: string, webp: Buffer): Promise<boolean> {
  const supabase = criarClienteAdmin();
  const caminho = `${grupoId}/${randomUUID()}.webp`;
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, webp, { contentType: 'image/webp', upsert: false });
  if (error) {
    console.error('[capa] envio falhou', error.message);
    return false;
  }
  try {
    const [antes] = await sql<{ capa_caminho: string | null }[]>`select capa_caminho from public.grupos where id = ${grupoId}`;
    await sql`update public.grupos set capa_tipo = 'foto', capa_caminho = ${caminho} where id = ${grupoId}`;
    if (antes?.capa_caminho) await supabase.storage.from(BUCKET).remove([antes.capa_caminho]);
    return true;
  } catch (e) {
    console.error('[capa] gravação falhou', e instanceof Error ? e.message : e);
    await supabase.storage.from(BUCKET).remove([caminho]);
    return false;
  }
}

/** Volta para arte e apaga a foto. Usado pela organizadora e pela administração. */
export async function removerFoto(grupoId: string): Promise<void> {
  const [g] = await sql<{ capa_caminho: string | null }[]>`select capa_caminho from public.grupos where id = ${grupoId}`;
  await sql`update public.grupos set capa_tipo = 'arte', capa_caminho = null where id = ${grupoId}`;
  if (g?.capa_caminho) await apagarArquivos([g.capa_caminho]);
}

/** Apaga arquivos do bucket. Quem chama já conferiu a permissão na sessão. */
export async function apagarArquivos(caminhos: string[]): Promise<void> {
  if (!caminhos.length) return;
  const { error } = await criarClienteAdmin().storage.from(BUCKET).remove(caminhos);
  if (error) console.error('[capa] remoção falhou', error.message);
}

/** Baixa a capa. Pela via 1 (membro) ou, na página pública do convite, pelo admin. */
export async function baixarCapa(caminho: string, comAdmin: boolean): Promise<ArrayBuffer | null> {
  const cliente = comAdmin ? criarClienteAdmin() : await criarClienteServidor();
  const { data, error } = await cliente.storage.from(BUCKET).download(caminho);
  if (error || !data) return null;
  return data.arrayBuffer();
}
