'use server';
import { revalidatePath } from 'next/cache';
/** Login, cadastro, conta e saída. */
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { criarClienteServidor, criarClienteAdmin } from '@/lib/supabase/server';
import { exigirSessao, ehUuid, lerSessao, ehContaDeConvidado, RECUSA_CONVIDADO } from '@/lib/acesso';
import { esquecerInscricaoDesteAparelho } from '@/lib/push';
import { prepararExclusaoDaConta } from '@/lib/dados/conta';
import { contaNovaDeIdentidadeBanida, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { recusarIdentidadeBanida } from '@/lib/dados/identidade-banida';
import { apagarArquivos } from '@/lib/dados/capas';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';
import { VERSAO_DOS_TERMOS } from '@/lib/termos';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { executarEntrada } from '@/lib/fluxo-convite';
import { errosPorCampo, ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';
import { ehAvatar } from '@/lib/avatares';
import { consumir, HORA } from '@/lib/limite';
import { texto } from '@/lib/form';
import { comecarLigacaoDoGoogle } from '@/lib/sessao-pelo-celular';
import { ehProvedorAtivo, NOME_DO_PROVEDOR, nomesDosProvedoresAtivos } from '@/lib/provedores';

/** Escopos mínimos de cada provedor (RN-01). Valem quando Facebook e Microsoft forem ligados. */
const ESCOPOS: Record<string, string | undefined> = { google: undefined, facebook: 'email public_profile', azure: 'email openid profile' };

/** Começa o login social. O destino depois do provedor é sempre o mesmo caminho fixo. */
export async function entrarCom(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const provedor = dados.get('provedor');
  if (!ehProvedorAtivo(provedor)) return { erro: `Entre com ${nomesDosProvedoresAtivos()}.` };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provedor,
    options: {
      redirectTo: `${env.NEXT_PUBLIC_SITE_URL}${rota.retornoDoLogin()}`,
      scopes: ESCOPOS[provedor],
    },
  });
  if (error || !data.url) {
    return { erro: `Não conseguimos concluir a entrada com o ${NOME_DO_PROVEDOR[provedor]}. Tente de novo ou use outra conta.` };
  }
  redirect(data.url);
}

/**
 * Spec 0004, RF-241: a conta de convidado liga o Google e vira conta completa. A conta é a
 * mesma; o retorno do login confere a identidade nova e tira a marca de convidado.
 */
export async function completarContaComGoogle(): Promise<Resultado> {
  const sessao = await exigirSessao();
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await ehContaDeConvidado(sessao))) redirect(rota.minhaConta());
  const url = await comecarLigacaoDoGoogle();
  if (!url) return { erro: 'Não conseguimos abrir o Google agora. Tente de novo daqui a pouco.' };
  redirect(url);
}

const esquemaCadastro = z.object({
  nomeCompleto: z.string().trim().min(3, 'Escreva o nome completo, com pelo menos 3 letras.').max(80, 'Use até 80 caracteres.'),
  apelido: z.string().trim().min(2, 'Escreva como te chamam, com pelo menos 2 letras.').max(24, 'Use até 24 caracteres.'),
  aceite: z.literal('sim', { error: 'Para continuar, aceite os Termos e a Política de privacidade.' }),
});

export async function concluirCadastro(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao({ cadastro: false });
  if (await contaNovaDeIdentidadeBanida(sessao.usuarioId)) await recusarIdentidadeBanida(sessao.usuarioId);
  const v = esquemaCadastro.safeParse({
    nomeCompleto: dados.get('nomeCompleto') ?? '',
    apelido: dados.get('apelido') ?? '',
    aceite: dados.get('aceite') ?? '',
  });
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  await sql`
    update public.perfis
       set nome_completo = ${v.data.nomeCompleto}, apelido = ${v.data.apelido},
           termos_versao = ${VERSAO_DOS_TERMOS}, termos_aceitos_em = now(),
           cadastro_completo_em = coalesce(cadastro_completo_em, now())
     where id = ${sessao.usuarioId}
  `;
  if (await lerCodigoPendente()) {
    const r = await executarEntrada(sessao.usuarioId);
    if ('erro' in r) return { erro: `Seu cadastro está pronto, mas não deu para entrar no grupo. ${r.erro}` };
    revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
    redirect(rota.grupo(r.dados));
  }
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupos());
}

const esquemaConta = esquemaCadastro.omit({ aceite: true });

export async function salvarConta(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao();
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  // Spec 0004, RF-239: a conta de convidado não muda nome nem apelido.
  if (await ehContaDeConvidado(sessao)) return { erro: RECUSA_CONVIDADO };
  const v = esquemaConta.safeParse({ nomeCompleto: dados.get('nomeCompleto') ?? '', apelido: dados.get('apelido') ?? '' });
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  await sql`
    update public.perfis set nome_completo = ${v.data.nomeCompleto}, apelido = ${v.data.apelido}
     where id = ${sessao.usuarioId}
  `;
  return { ok: true };
}

/**
 * Spec 0005, RF-254 e RN-252: escolhe o avatar (uma chave da lista do site) ou volta às
 * iniciais (campo vazio). Muda só a coluna `avatar`, então vale também para a conta de
 * convidado, que continua sem trocar o nome (o gatilho do banco garante).
 */
export async function escolherAvatar(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao();
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const valor = texto(dados, 'avatar');
  if (valor !== '' && !ehAvatar(valor)) return { erro: 'Escolha um dos desenhos da lista ou as suas iniciais.' };
  if (!(await consumir(`avatar:${sessao.usuarioId}`, 60, HORA))) return { erro: ERRO_LIMITE };
  await sql`update public.perfis set avatar = ${valor === '' ? null : valor} where id = ${sessao.usuarioId}`;
  revalidatePath('/', 'layout'); // o avatar aparece no cabeçalho e em todas as páginas do grupo
  return { ok: true };
}

export async function sair(): Promise<void> {
  // Este aparelho para de receber os avisos de quem está saindo.
  const sessao = await lerSessao();
  if (sessao) await esquecerInscricaoDesteAparelho(sessao.usuarioId);
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect(rota.inicio());
}

/**
 * RN-38. Confirmação por digitação de EXCLUIR. Escolhas chegam como
 * `assumir:<grupoId>` = usuarioId ou 'excluir'; o que não for válido cai no membro mais antigo.
 */
export async function excluirMinhaConta(_: Resultado | null, dados: FormData): Promise<Resultado> {
  // Quem está bloqueado ou suspenso também exclui a própria conta (spec 0003, seção 15).
  const sessao = await exigirSessao({ cadastro: false, suspensa: true });
  if (String(dados.get('confirmacao') ?? '').trim().toUpperCase() !== 'EXCLUIR') {
    return { erro: 'Para confirmar, digite EXCLUIR.', campos: { confirmacao: 'Digite EXCLUIR' } };
  }
  const escolhas = new Map<string, string>();
  for (const [k, v] of dados.entries()) {
    if (!k.startsWith('assumir:') || typeof v !== 'string') continue;
    const grupoId = k.slice('assumir:'.length);
    if (ehUuid(grupoId) && (v === 'excluir' || ehUuid(v))) escolhas.set(grupoId, v);
  }
  const capas = await prepararExclusaoDaConta(sessao.usuarioId, escolhas);
  if (capas.length) await apagarArquivos(capas);
  const { error } = await criarClienteAdmin().auth.admin.deleteUser(sessao.usuarioId);
  if (error && error.status !== 404) return { erro: ERRO_INESPERADO };
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect(rota.contaExcluida());
}
