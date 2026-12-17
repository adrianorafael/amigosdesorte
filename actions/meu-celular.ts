'use server';
/**
 * O celular da conta completa (spec 0004, RF-242 a RF-245). A conta vem da sessão; o
 * número e o PIN, do formulário, conferidos aqui a cada vez.
 */
import { celularBanido, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirSessao, ehContaDeConvidado, RECUSA_CONVIDADO } from '@/lib/acesso';
import { validarCelular } from '@/lib/celular';
import { donoDoNumero, gravarMeuCelular, juntarContaDeConvidado } from '@/lib/dados/meu-celular';
import { lerCelularDaConta } from '@/lib/dados/celulares';
import { conferirPin } from '@/lib/dados/entrada-pelo-celular';
import { apagarUsuario } from '@/lib/sessao-pelo-celular';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { consumir, hashDoIp, HORA } from '@/lib/limite';
import { texto } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const DE_OUTRA_CONTA = 'Esse número já é de outra conta do Amigos de Sorte. Confira o número ou use outro.';
const ERRO_DO_PIN = 'Não deu para juntar com esse celular e PIN.';

/** 20 tentativas por conta e 30 por IP por hora, somando número e PIN. */
async function cabeNoLimite(usuarioId: string): Promise<boolean> {
  return (await consumir(`meu-celular:${usuarioId}`, 20, HORA)) && (await consumir(`celular:ip:${await hashDoIp()}`, 30, HORA));
}

/** Depois do celular: quem trocou volta para Minha conta; quem cadastrou segue o caminho. */
async function seguir(trocou: boolean): Promise<never> {
  revalidatePath('/', 'layout');
  if (trocou) redirect(rota.minhaConta());
  if (await lerCodigoPendente()) redirect(rota.entrarNoGrupo());
  redirect(rota.grupos());
}

/**
 * RN-243 e RF-245: o celular da conta. Número livre é gravado; número de outra conta
 * completa é recusado (RF-244); número de conta de convidado devolve a pergunta "Este número
 * ainda é seu?" (RF-243), com o número em `dados`.
 */
export async function informarMeuCelular(_: Resultado<string> | null, dados: FormData): Promise<Resultado<string>> {
  const sessao = await exigirSessao({ celular: false });
  if (await ehContaDeConvidado(sessao)) return { erro: RECUSA_CONVIDADO };
  const v = validarCelular(texto(dados, 'celular'));
  if (!v.ok) return { erro: v.erro, campos: { celular: v.erro } };
  if (!(await cabeNoLimite(sessao.usuarioId))) return { erro: ERRO_LIMITE };
  const atual = await lerCelularDaConta(sessao.usuarioId);
  // Conta suspensa não troca o número; quem ainda não tem celular cadastra, senão não entra (RN-243).
  if (atual !== null) {
    const recusaDaConta = await recusaDeEscritaDaSessao();
    if (recusaDaConta) return { erro: recusaDaConta };
  }
  // Spec 0003, seção 15: número banido recebe a mesma resposta de número de outra conta.
  if (await celularBanido(v.numero)) return { erro: DE_OUTRA_CONTA, campos: { celular: DE_OUTRA_CONTA } };
  const dono = await donoDoNumero(sessao.usuarioId, v.numero);
  if (dono === 'meu') return seguir(atual !== null && atual !== v.numero);
  if (dono === 'outra-conta') return { erro: DE_OUTRA_CONTA, campos: { celular: DE_OUTRA_CONTA } };
  if (dono === 'convidado') return { ok: true, dados: v.numero };
  if (!(await gravarMeuCelular(sessao.usuarioId, v.numero, atual !== null))) {
    return { erro: DE_OUTRA_CONTA, campos: { celular: DE_OUTRA_CONTA } };
  }
  return seguir(atual !== null);
}

/**
 * RF-243, "Sim": confere o PIN da conta de convidado do número e junta as contas (RN-245).
 * PIN errado conta para o bloqueio do número (RN-239) e não move nada (CT-SEC-210).
 */
export async function juntarComContaDoCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const sessao = await exigirSessao({ celular: false });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (await ehContaDeConvidado(sessao)) return { erro: RECUSA_CONVIDADO };
  const v = validarCelular(texto(dados, 'celular'));
  const pin = texto(dados, 'pin');
  if (!v.ok || !/^\d{6}$/.test(pin)) return { erro: ERRO_DO_PIN, campos: { pin: ERRO_DO_PIN } };
  if (!(await cabeNoLimite(sessao.usuarioId))) return { erro: ERRO_LIMITE };
  if ((await donoDoNumero(sessao.usuarioId, v.numero)) !== 'convidado') return { erro: ERRO_DO_PIN, campos: { pin: ERRO_DO_PIN } };
  const origem = await conferirPin(v.numero, pin);
  if (!origem) return { erro: ERRO_DO_PIN, campos: { pin: ERRO_DO_PIN } };
  const atual = await lerCelularDaConta(sessao.usuarioId);
  const conflito = await juntarContaDeConvidado(origem, sessao.usuarioId);
  if (conflito) {
    return { erro: `Você está duas vezes no grupo ${conflito}. Peça para quem organiza liberar o seu número nesse grupo e tente de novo.` };
  }
  await apagarUsuario(origem);
  return seguir(atual !== null);
}
