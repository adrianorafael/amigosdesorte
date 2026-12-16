/**
 * Capas no Storage (bucket privado `capas`, pasta = id do grupo).
 * Envio pela via 1: a política do bucket exige ser organizadora da pasta.
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { sql } from '@/lib/db';
import { criarClienteServidor, criarClienteAdmin } from '@/lib/supabase/server';

const BUCKET = 'capas';

/** Sobe a nova capa, troca no grupo e apaga a antiga. Se a troca falhar, apaga a nova. */
export async function trocarCapa(grupoId: string, webp: Buffer): Promise<boolean> {
  const supabase = await criarClienteServidor();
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
export async function removerFoto(grupoId: string, comAdmin = false): Promise<void> {
  const [g] = await sql<{ capa_caminho: string | null }[]>`select capa_caminho from public.grupos where id = ${grupoId}`;
  await sql`update public.grupos set capa_tipo = 'arte', capa_caminho = null where id = ${grupoId}`;
  if (g?.capa_caminho) await apagarArquivos([g.capa_caminho], comAdmin);
}

export async function apagarArquivos(caminhos: string[], comAdmin = true): Promise<void> {
  if (!caminhos.length) return;
  const cliente = comAdmin ? criarClienteAdmin() : await criarClienteServidor();
  const { error } = await cliente.storage.from(BUCKET).remove(caminhos);
  if (error) console.error('[capa] remoção falhou', error.message);
}

/** Baixa a capa. Pela via 1 (membro) ou, na página pública do convite, pelo admin. */
export async function baixarCapa(caminho: string, comAdmin: boolean): Promise<ArrayBuffer | null> {
  const cliente = comAdmin ? criarClienteAdmin() : await criarClienteServidor();
  const { data, error } = await cliente.storage.from(BUCKET).download(caminho);
  if (error || !data) return null;
  return data.arrayBuffer();
}
