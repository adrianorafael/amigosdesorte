import 'server-only';
import { lerPerfil, type Sessao } from '@/lib/acesso';
import { contarNaoLidos } from '@/lib/dados/avisos';
import type { Logado } from '@/components/cabecalho';

/** O que o cabeçalho mostra para quem está logado. Sem cadastro completo, nada. */
export async function dadosDoCabecalho(sessao: Sessao | null): Promise<Logado | null> {
  if (!sessao) return null;
  const perfil = await lerPerfil(sessao.usuarioId);
  if (!perfil?.cadastroCompleto) return null;
  return { apelido: perfil.apelido ?? null, naoLidos: await contarNaoLidos(sessao.usuarioId), admin: sessao.papel === 'admin' };
}
