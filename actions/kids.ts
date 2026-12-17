'use server';
/**
 * Amigos Kids (spec 0002). Fatia 1: ligar, desligar, cadastrar, editar e tirar criança; e o
 * avatar da criança (spec 0005, RF-255). Fatia 3: quem não se tira, a chave "Irmãos podem
 * se tirar", sortear, desfazer, sortear de novo e ver quem a criança tirou. A resposta do
 * sorteio nunca contém pares.
 * Só ações; as auxiliares ficam em `lib/dados/kids.ts` e `lib/acesso-kids.ts`. Quem age vem
 * sempre da sessão; `criancaId` vem do formulário e é conferido contra a sessão. Nenhum
 * log guarda nome de criança.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ehUuid, exigirOrganizador } from '@/lib/acesso';
import { exigirKidsAtivo, exigirOrganizadorKids, exigirResponsavel, papelNoKids } from '@/lib/acesso-kids';
import {
  apagarParKids as apagarPar,
  cadastrarCrianca as cadastrar,
  desligarKids,
  mudarIrmaosKids as mudarIrmaos,
  salvarParKids as salvarPar,
  editarCrianca as editar,
  escolherAvatarDaCrianca as gravarAvatar,
  ligarKids,
  tirarCrianca as tirar,
} from '@/lib/dados/kids';
import { desfazerSorteioKids as desfazerNoBanco } from '@/lib/dados/kids-sorteio';
import { revalidarKids, sortearAsCriancas } from '@/lib/sortear-criancas';
import { quemACriancaTirou } from '@/lib/dados/kids-segredo';
import { listaDaCriancaSorteada } from '@/lib/dados/kids-desejos';
import type { Desejo } from '@/lib/dados/membros';
import { recusaDeEscrita, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { esquemaCrianca } from '@/lib/esquemas/kids';
import { formatarIdade } from '@/lib/servicos/kids';
import { consumir, DIA, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ehAvatar } from '@/lib/avatares';
import { ERRO_INESPERADO, ERRO_LIMITE, errosPorCampo, type Resultado } from '@/lib/resultado';

const ENCERRADO = 'Este grupo já foi encerrado. O Amigos Kids fica só para leitura.';
const SORTEADO_CADASTRO = 'O sorteio das crianças já foi feito. Peça a quem organiza para desfazer e cadastre de novo.';

function lerCrianca(dados: FormData) {
  return esquemaCrianca.safeParse({
    nome: texto(dados, 'nome'),
    idadeValor: texto(dados, 'idadeValor'),
    idadeUnidade: texto(dados, 'idadeUnidade'),
  });
}

/** RF-080, RN-46: só quem organiza o grupo liga. */
export async function ligarAmigosKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await ligarKids(grupoId, sessao.usuarioId);
  if (r === 'encerrado') return { erro: 'Este grupo já foi encerrado. Não dá para ligar o Amigos Kids.' };
  revalidarKids(grupoId);
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** RF-081, RN-47: só quem organiza o grupo desliga, digitando "desligar". */
export async function desligarAmigosKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (texto(dados, 'confirmacao').trim().toLowerCase() !== 'desligar') return { erro: 'Digite desligar para confirmar.' };
  const r = await desligarKids(grupoId, sessao.usuarioId);
  if (r === 'sorteado') return { erro: 'O sorteio das crianças já foi feito. Desfaça o sorteio antes de desligar.' };
  revalidarKids(grupoId);
  revalidatePath('/', 'layout');
  return { ok: true };
}

/** RF-082, RN-51, RN-52: qualquer membro cadastra, com o aceite marcado. */
export async function cadastrarCrianca(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirKidsAtivo(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const v = lerCrianca(dados);
  const campos = v.success ? {} : errosPorCampo(v.error.issues);
  if (dados.get('aceite') !== 'sim') campos.aceite = 'Marque a caixa para confirmar que você é responsável pela criança.';
  if (!v.success || Object.keys(campos).length) return { erro: 'Confira os campos marcados.', campos };
  if (!(await consumir(`kids-cadastro:${sessao.usuarioId}`, 10, HORA))) return { erro: ERRO_LIMITE };
  const r = await cadastrar(grupoId, sessao.usuarioId, v.data);
  if (!r.ok) {
    if (r.motivo === 'limite_pessoa') return { erro: 'Você já cadastrou 6 crianças neste grupo.' };
    if (r.motivo === 'limite_grupo') return { erro: 'Este grupo já tem 100 crianças, o máximo do Amigos Kids.' };
    if (r.motivo === 'sorteado') return { erro: SORTEADO_CADASTRO };
    if (r.motivo === 'encerrado') return { erro: ENCERRADO };
    return { erro: ERRO_INESPERADO };
  }
  revalidarKids(grupoId);
  redirect(rota.crianca(grupoId, r.criancaId));
}

/** RF-083, RN-53: qualquer responsável aceito edita nome e idade. */
export async function editarCrianca(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const v = lerCrianca(dados);
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  const r = await editar(grupoId, criancaId, sessao.usuarioId, v.data);
  if (r === 'encerrado') return { erro: ENCERRADO };
  if (r === 'nao_encontrada') return { erro: ERRO_INESPERADO };
  revalidarKids(grupoId);
  revalidatePath(rota.crianca(grupoId, criancaId));
  return { ok: true };
}

/** RF-255: qualquer responsável aceito escolhe o avatar da criança, na mesma grade da conta. */
export async function escolherAvatarDaCrianca(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const valor = texto(dados, 'avatar');
  if (valor !== '' && !ehAvatar(valor)) return { erro: 'Escolha um dos desenhos da lista ou a inicial.' };
  if (!(await consumir(`avatar:${sessao.usuarioId}`, 60, HORA))) return { erro: ERRO_LIMITE };
  const r = await gravarAvatar(grupoId, criancaId, sessao.usuarioId, valor === '' ? null : valor);
  if (r === 'encerrado') return { erro: ENCERRADO };
  if (r === 'nao_encontrada') return { erro: ERRO_INESPERADO };
  revalidarKids(grupoId);
  revalidatePath(rota.crianca(grupoId, criancaId));
  return { ok: true };
}

/**
 * RF-083, RN-53, RN-48: tira a criança. Responsável aceito ou quem organiza o grupo ou o
 * Amigos Kids (moderação). Com o sorteio das crianças feito, só quem organiza tira, e isso
 * desfaz o sorteio. Com o grupo encerrado, o responsável apaga os dados.
 */
export async function tirarCrianca(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao, membro, roda } = await exigirKidsAtivo(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const papel = papelNoKids(sessao, membro, roda);
  const r = await tirar(grupoId, criancaId, sessao.usuarioId, papel.organizoOGrupo || papel.organizoOKids);
  if (r === 'sorteado') return { erro: 'O sorteio das crianças já foi feito. Fale com quem organiza o Amigos Kids para tirar a criança.' };
  if (r === 'nao_encontrada') return { erro: ERRO_INESPERADO };
  revalidarKids(grupoId);
  redirect(dados.get('voltar') === 'organizacao' ? rota.organizacaoKids(grupoId) : rota.amigosKids(grupoId));
}

const TRAVADO = 'O sorteio das crianças já foi feito. Desfaça o sorteio para mudar quem não se tira.';

/** RF-086, RN-57: quem organiza o Amigos Kids marca um par de crianças que não se tiram. */
export async function salvarParKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  await exigirOrganizadorKids(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const a = uuidDe(dados, 'criancaA');
  const b = uuidDe(dados, 'criancaB');
  if (!a || !b) return { erro: 'Escolha as duas crianças.' };
  if (a === b) return { erro: 'Escolha duas crianças diferentes.' };
  const r = await salvarPar(grupoId, a, b);
  if (r === 'sorteado') return { erro: TRAVADO };
  if (r === 'invalido') return { erro: 'Essas crianças não estão mais no Amigos Kids.' };
  if (r === 'limite') return { erro: 'O Amigos Kids já tem 50 pares marcados, o máximo.' };
  revalidarKids(grupoId);
  return { ok: true };
}

/** RF-086, RN-57: quem organiza o Amigos Kids tira um par marcado. */
export async function apagarParKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isInteger(id) || id <= 0) return { erro: ERRO_INESPERADO };
  await exigirOrganizadorKids(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if ((await apagarPar(grupoId, id)) === 'sorteado') return { erro: TRAVADO };
  revalidarKids(grupoId);
  return { ok: true };
}

/** RF-086, RN-55: só quem organiza o grupo liga ou desliga "Irmãos podem se tirar". */
export async function mudarIrmaosKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  await exigirKidsAtivo(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await mudarIrmaos(grupoId, sessao.usuarioId, texto(dados, 'ligar') === 'sim');
  if (r === 'sorteado') return { erro: 'O sorteio das crianças já foi feito. Desfaça o sorteio para mudar esta regra.' };
  revalidarKids(grupoId);
  return { ok: true };
}

async function sortearKids(dados: FormData, refazer: boolean): Promise<Resultado<{ numero: number }>> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizadorKids(grupoId, { escrita: true });
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  return sortearAsCriancas(grupoId, sessao.usuarioId, refazer);
}

/** RF-087, RN-58: primeiro sorteio das crianças. */
export async function fazerSorteioKids(_: unknown, dados: FormData) {
  return sortearKids(dados, false);
}

/** RF-089, RN-61: desfaz e sorteia as crianças na mesma transação. */
export async function sortearDeNovoKids(_: unknown, dados: FormData) {
  return sortearKids(dados, true);
}

/** RF-089, RN-61: desfaz o sorteio das crianças; os responsáveis são avisados. */
export async function desfazerSorteioKids(_: unknown, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizadorKids(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await consumir(`kids-desfazer:${grupoId}`, 10, DIA))) return { erro: ERRO_LIMITE };
  if (!(await desfazerNoBanco(grupoId, sessao.usuarioId))) return { erro: 'Não há sorteio das crianças para desfazer.' };
  revalidarKids(grupoId);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export type RevelacaoKids = {
  criancaId: string;
  nome: string;
  idade: string;
  avatar: string | null;
  responsaveis: string[];
  mesmaCasa: boolean;
  /** A lista da criança tirada, lida pela via 1: a RLS (`privado.kids_tirei_no_grupo`) decide. */
  desejos: Desejo[];
};

const NAO_ABRIU = 'Não conseguimos mostrar quem a criança tirou. Tente de novo.';

/**
 * RF-090, RN-63: o nome que a criança tirou só sai daqui, no toque, para um responsável
 * aceito dela. `criancaId` vem da página e é conferido contra a sessão.
 */
export async function revelarQuemACriancaTirou(grupoId: string, criancaId: string): Promise<Resultado<RevelacaoKids>> {
  if (!ehUuid(grupoId) || !ehUuid(criancaId)) return { erro: NAO_ABRIU };
  const { sessao } = await exigirResponsavel(grupoId, criancaId);
  const par = await quemACriancaTirou(grupoId, criancaId, sessao.usuarioId);
  if (!par) return { erro: 'O sorteio das crianças ainda não foi feito.' };
  return {
    ok: true,
    dados: {
      criancaId: par.criancaId,
      nome: par.nome,
      idade: formatarIdade(par.idadeValor, par.idadeUnidade),
      avatar: par.avatar,
      responsaveis: par.responsaveis,
      mesmaCasa: par.mesmaCasa,
      desejos: await listaDaCriancaSorteada(par.criancaId),
    },
  };
}
