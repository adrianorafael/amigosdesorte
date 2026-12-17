import 'server-only';
import { lerPerfil, type Sessao } from '@/lib/acesso';
import { contarNaoLidos } from '@/lib/dados/avisos';
import { listarMeusGrupos } from '@/lib/dados/grupos';
import { contarPrivadasNaoLidasPorGrupo } from '@/lib/dados/mensagens-privadas';
import type { Logado } from '@/components/cabecalho';

/**
 * O que o cabeçalho mostra para quem está logado. Sem cadastro completo, nada.
 * Dos grupos vão só id, nome, status, os dois papéis e o número de mensagens com nome não
 * lidas: nada do sorteio chega ao navegador por aqui (regra 2).
 */
export async function dadosDoCabecalho(sessao: Sessao | null): Promise<Logado | null> {
  if (!sessao) return null;
  const perfil = await lerPerfil(sessao.usuarioId);
  if (!perfil?.cadastroCompleto) return null;
  const [naoLidos, meus, novas] = await Promise.all([
    contarNaoLidos(sessao.usuarioId),
    listarMeusGrupos(sessao.usuarioId),
    contarPrivadasNaoLidasPorGrupo(sessao.usuarioId),
  ]);
  return {
    apelido: perfil.apelido ?? null,
    naoLidos,
    admin: sessao.papel === 'admin',
    grupos: meus.map((g) => ({ id: g.id, nome: g.nome, status: g.status, organizo: g.souOrganizador, participo: g.participo, mensagensNovas: novas.get(g.id) ?? 0 })),
  };
}
