'use server';
/**
 * Revelação (RN-32). O nome não vem no HTML: só sai daqui, no toque.
 * Leitura pela via 1: a RLS de `atribuicoes` só mostra a linha de quem tira.
 */
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { criarClienteServidor } from '@/lib/supabase/server';
import type { Resultado } from '@/lib/resultado';

export type Revelacao = {
  /** Para o link do perfil (spec 0005, RF-248). Só vai para quem tirou, depois de abrir a porta. */
  pessoaId: string;
  apelido: string;
  nomeCompleto: string;
  desejos: { id: number; titulo: string; observacao: string | null; precoCentavos: number | null; link: string | null }[];
};

const FALHOU = 'Não conseguimos mostrar quem você tirou. Tente de novo.';

export async function abrirPorta(grupoId: string): Promise<Resultado<Revelacao>> {
  if (!ehUuid(grupoId)) return { erro: FALHOU };
  const { membro } = await exigirMembro(grupoId);
  if (!membro.participaSorteio) return { erro: 'Você só organiza este grupo, então não participa do sorteio.' };
  const supabase = await criarClienteServidor();
  const { data: sorteio } = await supabase.from('sorteios').select('id').eq('grupo_id', grupoId).eq('status', 'ativo').maybeSingle();
  if (!sorteio) return { erro: 'O sorteio ainda não foi feito.' };
  const { data: par, error } = await supabase
    .from('atribuicoes')
    .select('id, quem_recebe_id, revelado_em')
    .eq('sorteio_id', sorteio.id)
    .maybeSingle();
  if (error || !par) return { erro: FALHOU };
  const [{ data: perfil }, { data: desejos }] = await Promise.all([
    supabase.from('perfis').select('apelido, nome_completo').eq('id', par.quem_recebe_id).maybeSingle(),
    supabase.from('desejos').select('id, titulo, observacao, preco_centavos, link').eq('grupo_id', grupoId).eq('usuario_id', par.quem_recebe_id).order('ordem').order('id'),
  ]);
  if (!perfil) return { erro: FALHOU };
  if (!par.revelado_em) await supabase.from('atribuicoes').update({ revelado_em: new Date().toISOString() }).eq('id', par.id);
  return {
    ok: true,
    dados: {
      pessoaId: par.quem_recebe_id,
      apelido: perfil.apelido ?? 'Sem nome',
      nomeCompleto: perfil.nome_completo ?? '',
      desejos: (desejos ?? []).map((d) => ({ id: Number(d.id), titulo: d.titulo, observacao: d.observacao, precoCentavos: d.preco_centavos, link: d.link })),
    },
  };
}
