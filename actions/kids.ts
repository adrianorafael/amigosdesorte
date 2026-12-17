'use server';
/**
 * Amigos Kids, fatia 1 (spec 0002): ligar, desligar, cadastrar, editar e tirar criança; e o
 * avatar da criança (spec 0005, RF-255).
 * Só ações; as auxiliares ficam em `lib/dados/kids.ts` e `lib/acesso-kids.ts`. Quem age vem
 * sempre da sessão; `criancaId` vem do formulário e é conferido contra a sessão. Nenhum
 * log guarda nome de criança.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { exigirMembro, exigirOrganizador } from '@/lib/acesso';
import { exigirKidsAtivo, exigirResponsavel } from '@/lib/acesso-kids';
import {
  cadastrarCrianca as cadastrar,
  desligarKids,
  editarCrianca as editar,
  escolherAvatarDaCrianca as gravarAvatar,
  ligarKids,
  tirarCrianca as tirar,
} from '@/lib/dados/kids';
import { esquemaCrianca } from '@/lib/esquemas/kids';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ehAvatar } from '@/lib/avatares';
import { ERRO_INESPERADO, ERRO_LIMITE, errosPorCampo, type Resultado } from '@/lib/resultado';

const ENCERRADO = 'Este grupo já foi encerrado. O Amigos Kids fica só para leitura.';
const SORTEADO_CADASTRO = 'O sorteio das crianças já foi feito. Peça a quem organiza para desfazer e cadastre de novo.';

function revalidarKids(grupoId: string) {
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.amigosKids(grupoId));
  revalidatePath(rota.organizacao(grupoId));
}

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
  const { sessao } = await exigirOrganizador(grupoId);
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
  const { sessao } = await exigirOrganizador(grupoId);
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
  const { sessao } = await exigirKidsAtivo(grupoId);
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
  const { sessao } = await exigirResponsavel(grupoId, criancaId);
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
  const { sessao } = await exigirResponsavel(grupoId, criancaId);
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
 * RF-083, RN-53, RN-48: tira a criança. Responsável aceito ou quem organiza o grupo
 * (moderação). Com o grupo encerrado, o responsável apaga os dados.
 */
export async function tirarCrianca(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao, membro } = await exigirMembro(grupoId);
  await exigirKidsAtivo(grupoId);
  const r = await tirar(grupoId, criancaId, sessao.usuarioId, membro.papel === 'organizador');
  if (r === 'sorteado') return { erro: 'O sorteio das crianças já foi feito. Fale com quem organiza o Amigos Kids para tirar a criança.' };
  if (r === 'nao_encontrada') return { erro: ERRO_INESPERADO };
  revalidarKids(grupoId);
  redirect(rota.amigosKids(grupoId));
}
