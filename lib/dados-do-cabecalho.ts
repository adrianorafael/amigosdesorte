import 'server-only';
import { lerPerfil, type Sessao } from '@/lib/acesso';
import { contarNaoLidos } from '@/lib/dados/avisos';
import { listarMeusGrupos } from '@/lib/dados/grupos';
import { contarConversasComNovas } from '@/lib/dados/chat';
import type { Logado } from '@/components/cabecalho';

/**
 * O que o cabeçalho mostra para quem está logado. Sem cadastro completo, nada.
 * Dos grupos vão só id, nome e status, para o menu trocar de grupo: nada do sorteio chega ao
 * navegador por aqui (regra 2). O que é de cada grupo (abas, contagens) vem do layout do grupo.
 */
export async function dadosDoCabecalho(sessao: Sessao | null): Promise<Logado | null> {
  if (!sessao) return null;
  const perfil = await lerPerfil(sessao.usuarioId);
  if (!perfil?.cadastroCompleto) return null;
  const [naoLidos, meus, conversasNovas] = await Promise.all([
    contarNaoLidos(sessao.usuarioId),
    listarMeusGrupos(sessao.usuarioId),
    contarConversasComNovas(sessao.usuarioId),
  ]);
  return {
    apelido: perfil.apelido ?? null,
    naoLidos,
    admin: sessao.papel === 'admin',
    conversasNovas,
    grupos: meus.map((g) => ({ id: g.id, nome: g.nome, status: g.status, bloqueado: g.situacao === 'bloqueado' })),
    convidado: perfil.contaDeConvidado,
    eu: { id: sessao.usuarioId, nome: perfil.nomeCompleto, apelido: perfil.apelido, avatar: perfil.avatar },
  };
}
