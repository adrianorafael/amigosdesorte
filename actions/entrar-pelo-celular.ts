'use server';
/**
 * Entrar pelo celular, a partir do convite de um grupo com a opção ligada (spec 0004,
 * RF-236 a RF-240). Sem sessão até o fim: o número e o código são conferidos contra a lista
 * a cada passo, e a sessão só abre depois do PIN.
 */
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { lerSessao } from '@/lib/acesso';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { validarCelular, validarPin, ERRO_PIN } from '@/lib/celular';
import {
  conferirPin, contaDeConvidadoDoNumero, gravarContaDeConvidado, gravarPinNovo, grupoComEntradaPeloCelular,
  marcarQuemEntrou, situacaoDoNumero, type GrupoDoCelular,
} from '@/lib/dados/entrada-pelo-celular';
import { entrarPeloCodigo, TEXTO_DA_RECUSA } from '@/lib/dados/entrada';
import { celularBanido, recusaDeEscrita } from '@/lib/dados/medidas';
import {
  abrirSessao, apagarCelularPendente, apagarUsuario, criarUsuarioDeConvidado, guardarCelularPendente, lerCelularPendente,
} from '@/lib/sessao-pelo-celular';
import { consumir, hashDoIp, HORA } from '@/lib/limite';
import { marcarMomentoDoConvite } from '@/lib/push';
import { texto } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { VERSAO_DOS_TERMOS } from '@/lib/termos';
import { errosPorCampo, ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const FORA_DA_LISTA = 'Esse número não está na lista deste grupo. Fale com quem organiza.';
const ERRO_DO_PIN = 'Não deu para entrar com esse celular e PIN.';
const CONTA_COMPLETA = 'Esse número já é de uma conta com o Google. Volte e entre com o Google.';

/** RN-239: 30 tentativas por IP por hora, somando número e PIN, em qualquer número. */
async function cabeNoLimiteDoIp(): Promise<boolean> {
  return consumir(`celular:ip:${await hashDoIp()}`, 30, HORA);
}

/** Primeiro acesso só cabe em grupo aberto e com vaga. */
function recusaDoGrupo(g: GrupoDoCelular): string | null {
  if (g.status === 'sorteado') return TEXTO_DA_RECUSA.sorteado;
  if (g.status === 'encerrado') return TEXTO_DA_RECUSA.encerrado;
  if (g.cheio) return TEXTO_DA_RECUSA.cheio;
  return null;
}

/** Depois da sessão aberta: entra no grupo se o número está na lista e marca quem entrou. */
async function entrarNoGrupoDoConvite(codigo: string, g: GrupoDoCelular, numero: string, usuarioId: string): Promise<never> {
  await apagarCelularPendente();
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  if ((await situacaoDoNumero(g.grupoId, numero)) === 'fora' || (await recusaDeEscrita(usuarioId))) redirect(rota.grupos());
  const d = await entrarPeloCodigo(codigo, usuarioId);
  if (!d.ok) redirect(rota.grupos());
  await marcarQuemEntrou(g.grupoId, numero, usuarioId);
  if (!d.jaEra) await marcarMomentoDoConvite();
  redirect(rota.grupo(d.grupoId));
}

async function contexto(dados: FormData): Promise<{ codigo: string; grupo: GrupoDoCelular } | null> {
  const codigo = normalizarCodigo(texto(dados, 'codigo'));
  if (!codigo) return null;
  const grupo = await grupoComEntradaPeloCelular(codigo);
  return grupo ? { codigo, grupo } : null;
}

/** Passo 1: o número. Vai para o primeiro acesso ou para o PIN, sem dizer na tela qual é qual. */
export async function informarCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  if (await lerSessao()) redirect(rota.grupos());
  const ctx = await contexto(dados);
  if (!ctx) return { erro: FORA_DA_LISTA };
  const v = validarCelular(texto(dados, 'celular'));
  if (!v.ok) return { erro: v.erro, campos: { celular: v.erro } };
  if (!(await cabeNoLimiteDoIp())) return { erro: ERRO_LIMITE };
  // Spec 0003, seção 15: número banido recebe a mesma resposta de número fora da lista.
  if (await celularBanido(v.numero)) return { erro: FORA_DA_LISTA, campos: { celular: 'Número fora da lista' } };
  const situacao = await situacaoDoNumero(ctx.grupo.grupoId, v.numero);
  if (situacao === 'fora') return { erro: FORA_DA_LISTA, campos: { celular: 'Número fora da lista' } };
  if (situacao === 'google') return { erro: CONTA_COMPLETA };
  if (situacao === 'primeiro') {
    const recusa = recusaDoGrupo(ctx.grupo);
    if (recusa) return { erro: recusa };
  }
  await guardarCelularPendente(ctx.codigo, v.numero);
  redirect(situacao === 'pin' ? rota.pinDoCelular(ctx.codigo) : rota.primeiroAcessoPeloCelular(ctx.codigo));
}

const esquemaNome = z.string().trim()
  .min(2, 'Escreva como te chamam, com pelo menos 2 letras.')
  .max(24, 'Use até 24 caracteres.');

/**
 * Passo 2, primeiro acesso (RF-237): nome, PIN, a repetição do PIN e o aceite dos Termos.
 * Com o PIN zerado (RF-235), só o PIN novo: a conta é a mesma.
 */
export async function criarAcessoPeloCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  if (await lerSessao()) redirect(rota.grupos());
  const ctx = await contexto(dados);
  if (!ctx) return { erro: FORA_DA_LISTA };
  const numero = await lerCelularPendente(ctx.codigo);
  if (!numero) redirect(rota.entrarPeloCelular(ctx.codigo));
  if (!(await cabeNoLimiteDoIp())) return { erro: ERRO_LIMITE };

  const pin = texto(dados, 'pin');
  const campos: Record<string, string> = {};
  const situacao = await situacaoDoNumero(ctx.grupo.grupoId, numero);
  if (situacao !== 'primeiro' && situacao !== 'novo-pin') return { erro: FORA_DA_LISTA };
  let nome = '';
  if (situacao === 'primeiro') {
    const n = esquemaNome.safeParse(texto(dados, 'nome'));
    if (n.success) nome = n.data;
    else Object.assign(campos, errosPorCampo(n.error.issues.map((i) => ({ ...i, path: ['nome'] }))));
    if (texto(dados, 'aceite') !== 'sim') campos.aceite = 'Para continuar, aceite os Termos e a Política de privacidade.';
  }
  const p = validarPin(pin, numero);
  if (!p.ok) campos.pin = p.erro;
  else if (texto(dados, 'pinDeNovo') !== pin) campos.pinDeNovo = ERRO_PIN.diferente;
  if (Object.keys(campos).length) return { erro: 'Confira os campos marcados.', campos };

  if (situacao === 'novo-pin') {
    const conta = await contaDeConvidadoDoNumero(numero);
    if (!conta || !(await gravarPinNovo(conta.usuarioId, numero, pin))) return { erro: ERRO_INESPERADO };
    if (!(await abrirSessao(conta.usuarioId))) return { erro: ERRO_INESPERADO };
    return entrarNoGrupoDoConvite(ctx.codigo, ctx.grupo, numero, conta.usuarioId);
  }

  const recusa = recusaDoGrupo(ctx.grupo);
  if (recusa) return { erro: recusa };
  const usuarioId = await criarUsuarioDeConvidado();
  if (!usuarioId) return { erro: ERRO_INESPERADO };
  if (!(await gravarContaDeConvidado(usuarioId, numero, nome, pin, VERSAO_DOS_TERMOS))) {
    await apagarUsuario(usuarioId);
    return { erro: FORA_DA_LISTA };
  }
  if (!(await abrirSessao(usuarioId))) return { erro: ERRO_INESPERADO };
  return entrarNoGrupoDoConvite(ctx.codigo, ctx.grupo, numero, usuarioId);
}

/** Passo 2, acessos seguintes (RF-238): o PIN. A resposta nunca diz o que deu errado (RN-239). */
export async function entrarComPin(_: Resultado | null, dados: FormData): Promise<Resultado> {
  if (await lerSessao()) redirect(rota.grupos());
  const ctx = await contexto(dados);
  if (!ctx) return { erro: ERRO_DO_PIN };
  const numero = await lerCelularPendente(ctx.codigo);
  if (!numero) redirect(rota.entrarPeloCelular(ctx.codigo));
  if (!(await cabeNoLimiteDoIp())) return { erro: ERRO_LIMITE };
  const pin = texto(dados, 'pin');
  if (!/^\d{6}$/.test(pin)) return { erro: ERRO_PIN.formato, campos: { pin: ERRO_PIN.formato } };
  const usuarioId = await conferirPin(numero, pin);
  if (!usuarioId) return { erro: ERRO_DO_PIN, campos: { pin: 'Confira o PIN' } };
  if (!(await abrirSessao(usuarioId))) return { erro: ERRO_INESPERADO };
  return entrarNoGrupoDoConvite(ctx.codigo, ctx.grupo, numero, usuarioId);
}
