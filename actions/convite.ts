'use server';
import { revalidatePath } from 'next/cache';
/** Ações do convite: abrir pelo código, guardar o convite pendente e entrar no grupo. */
import { redirect } from 'next/navigation';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { buscarGrupoPorCodigo } from '@/lib/dados/convites';
import { consumir, hashDoIp, MINUTO } from '@/lib/limite';
import { codigoErradoEstourou, registrarCodigoErrado, executarEntrada } from '@/lib/fluxo-convite';
import { guardarCodigoPendente } from '@/lib/convite-pendente';
import { lerSessao, lerPerfil, exigirSessao } from '@/lib/acesso';
import { rota } from '@/lib/rotas';
import { ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const NAO_ACHAMOS = 'Não achamos esse convite. Confira o código ou peça um novo a quem organiza.';

export async function abrirCodigo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const ip = await hashDoIp();
  if (!(await consumir(`convite:ip:${ip}`, 20, MINUTO))) return { erro: ERRO_LIMITE };
  const sessao = await lerSessao();
  if (await codigoErradoEstourou(ip, sessao?.usuarioId ?? null)) return { erro: ERRO_LIMITE };
  const codigo = normalizarCodigo(String(dados.get('codigo') ?? ''));
  if (!codigo) return { erro: 'O código tem 8 letras e números, como K7QM-4XZP. Confira e tente de novo.', campos: { codigo: 'Código incompleto' } };
  const grupo = await buscarGrupoPorCodigo(codigo);
  if (!grupo) {
    await registrarCodigoErrado(ip, sessao?.usuarioId ?? null);
    return { erro: NAO_ACHAMOS, campos: { codigo: 'Convite não encontrado' } };
  }
  redirect(rota.convite(codigo));
}

/** "Entrar no grupo" na página do convite (RN-11). */
export async function guardarConvite(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const codigo = normalizarCodigo(String(dados.get('codigo') ?? ''));
  if (!codigo) return { erro: NAO_ACHAMOS };
  await guardarCodigoPendente(codigo);
  const sessao = await lerSessao();
  if (!sessao) redirect(rota.entrar());
  const perfil = await lerPerfil(sessao.usuarioId);
  if (!perfil.cadastroCompleto) redirect(rota.concluirCadastro());
  const r = await executarEntrada(sessao.usuarioId);
  if ('erro' in r) return r;
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupo(r.dados));
}

/** Chamado por /entrar-no-grupo ao carregar e pelo botão de quem está sem JavaScript. */
export async function entrarNoGrupo(): Promise<Resultado> {
  const sessao = await exigirSessao();
  const r = await executarEntrada(sessao.usuarioId);
  if ('erro' in r) return r;
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupo(r.dados));
}

