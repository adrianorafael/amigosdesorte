/**
 * O chat: caixa de mensagens de todos os grupos da pessoa, a conversa aberta e as opções de
 * nova mensagem. Junta o que já existe em `mensagens-privadas.ts` e `mensagens-anonimas.ts`,
 * sem consulta nova ao par do sorteio: o par sai só de `segredo.ts` (regra 2). Conversa
 * anônima não leva autor nem id de pessoa (regra 3). Quem pede vem sempre da sessão.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { lerMembro } from '@/lib/acesso';
import { lerGrupo, listarMeusGrupos } from '@/lib/dados/grupos';
import { quemEuTirei } from '@/lib/dados/segredo';
import {
  contarConversasPrivadasComNovas,
  euBloqueei,
  lerConversaPrivada,
  listarContatos,
  outraPessoaDoGrupo,
  ultimasConversasPrivadas,
} from '@/lib/dados/mensagens-privadas';
import {
  contarAnonimasComNovas,
  conversaSilenciada,
  lerConversa,
  marcarConversaComoLida,
  resumoDaConversa,
} from '@/lib/dados/mensagens-anonimas';
import {
  chaveDoAlvo,
  ordenarConversas,
  previa,
  type Alvo,
  type ConversaDoChat,
  type GrupoDaNovaMensagem,
  type ItemDaCaixa,
  type Lado,
  type OpcaoDeConversa,
} from '@/lib/chat';
import { rota } from '@/lib/rotas';

const LADOS: Lado[] = ['para-quem-tirei', 'de-quem-me-tirou'];
const QUEM_VOCE_TIROU = 'Quem você tirou';
const SEU_AMIGO_SECRETO = 'Seu amigo secreto';
const LEMBRETE_REFAZER = 'Se quem organiza refizer o sorteio, as conversas começam do zero e todo mundo é avisado.';
const SO_LEITURA_ENCERRADO = 'Este grupo já foi encerrado. A conversa fica só para leitura.';
const SO_LEITURA_SUSPENSO = 'Este grupo está suspenso pela administração. A conversa fica só para leitura.';

/** Grupos em que a pessoa tem par no sorteio ativo (as conversas anônimas existem). */
async function gruposComSorteio(usuarioId: string) {
  return (await listarMeusGrupos(usuarioId)).filter((g) => g.participo && g.revelei !== null && g.situacao !== 'bloqueado');
}

/**
 * Todas as conversas da pessoa, da mais recente para a mais antiga: as com nome que já têm
 * mensagem e, nos grupos com sorteio ativo, as duas anônimas (mesmo vazias, no fim). O nome
 * de quem ela tirou só aparece depois que a porta foi aberta.
 */
export async function listarConversas(usuarioId: string): Promise<ItemDaCaixa[]> {
  const [privadas, comSorteio] = await Promise.all([ultimasConversasPrivadas(usuarioId), gruposComSorteio(usuarioId)]);
  const itens: ItemDaCaixa[] = privadas.map((p) => {
    const alvo: Alvo = { tipo: 'privada', grupoId: p.grupoId, membroId: p.outroId };
    return {
      chave: chaveDoAlvo(alvo),
      alvo,
      titulo: p.apelido,
      anonima: false,
      grupoNome: p.grupoNome,
      previa: previa(p.texto),
      minha: p.minha,
      quando: p.criadoEm.toISOString(),
      novas: p.novas,
      pessoa: { id: p.outroId, nome: p.nomeCompleto, apelido: p.apelido, avatar: p.avatar },
    };
  });
  const anonimas = await Promise.all(
    comSorteio.flatMap((g) =>
      LADOS.map(async (lado): Promise<ItemDaCaixa | null> => {
        const r = await resumoDaConversa(g.id, usuarioId, lado);
        if (!r) return null;
        const alvo: Alvo = { tipo: 'anonima', grupoId: g.id, lado };
        const titulo = lado === 'de-quem-me-tirou' ? SEU_AMIGO_SECRETO : g.revelei && g.tirei ? g.tirei : QUEM_VOCE_TIROU;
        return {
          chave: chaveDoAlvo(alvo),
          alvo,
          titulo,
          anonima: true,
          grupoNome: g.nome,
          previa: r.ultima ? previa(r.ultima.texto) : null,
          minha: r.ultima?.minha ?? false,
          quando: r.ultima ? r.ultima.criadoEm.toISOString() : null,
          novas: r.novas,
          pessoa: null,
        };
      }),
    ),
  );
  for (const a of anonimas) if (a) itens.push(a);
  return ordenarConversas(itens);
}

/** O número da bolinha do balão: conversas com mensagem nova, com nome e anônimas. */
export async function contarConversasComNovas(usuarioId: string): Promise<number> {
  const comSorteio = await gruposComSorteio(usuarioId);
  const [privadas, anonimas] = await Promise.all([
    contarConversasPrivadasComNovas(usuarioId),
    contarAnonimasComNovas(usuarioId, comSorteio.map((g) => g.id)),
  ]);
  return privadas + anonimas;
}

const paraMensagens = (ms: { id: number; texto: string; criadoEm: Date; minha: boolean }[]) =>
  ms.map((m) => ({ id: m.id, texto: m.texto, quando: m.criadoEm.toISOString(), minha: m.minha }));

/**
 * Abre a conversa e marca como lido o que a pessoa recebeu nela. Null quando a pessoa não
 * é do grupo, quando a outra pessoa não é do mesmo grupo, ou quando quem só organiza pede
 * uma conversa anônima: a tela responde 404, como as páginas de sempre.
 */
export async function montarConversa(usuarioId: string, alvo: Alvo): Promise<ConversaDoChat | null> {
  const membro = await lerMembro(alvo.grupoId, usuarioId);
  if (!membro) return null;
  const grupo = await lerGrupo(alvo.grupoId);
  // Grupo bloqueado pela administração: ninguém lê nada dele (spec 0003, seção 16).
  if (!grupo || grupo.situacao === 'bloqueado') return null;
  const encerrado = grupo.soLeitura;
  const SO_LEITURA = grupo.situacao === 'suspenso' ? SO_LEITURA_SUSPENSO : SO_LEITURA_ENCERRADO;
  const grupoId = alvo.grupoId;

  if (alvo.tipo === 'privada') {
    const outro = await outraPessoaDoGrupo(grupoId, usuarioId, alvo.membroId);
    if (!outro) return null;
    const [par, bloqueei, conversa] = await Promise.all([
      membro.participaSorteio ? quemEuTirei(grupoId, usuarioId) : Promise.resolve(null),
      euBloqueei(grupoId, usuarioId, outro.usuarioId),
      lerConversaPrivada(grupoId, usuarioId, outro.usuarioId),
    ]);
    const tireiEssaPessoa = Boolean(par?.revelado && par.presenteadoId === outro.usuarioId);
    return {
      alvo,
      titulo: outro.apelido,
      anonima: false,
      grupoNome: grupo.nome,
      nomeDoOutro: outro.apelido,
      explicacao: 'Mensagem com o seu nome. Só vocês dois leem esta conversa, nem quem organiza vê.',
      alerta: tireiEssaPessoa
        ? {
            texto: 'Isso não revela que você tirou essa pessoa, mas o que você escrever pode.',
            link: encerrado ? null : { alvo: { tipo: 'anonima', grupoId, lado: 'para-quem-tirei' }, href: rota.paraQuemTirei(grupoId), texto: 'Escrever sem o meu nome' },
          }
        : null,
      trocar: null,
      lembrete: null,
      mensagens: paraMensagens(conversa),
      podeEscrever: !encerrado && !bloqueei,
      aviso: encerrado
        ? SO_LEITURA
        : bloqueei
          ? `Você bloqueou ${outro.apelido} neste grupo. Nenhum dos dois manda mensagem com nome ao outro até você desbloquear.`
          : null,
      placeholder: `Escrever para ${outro.apelido}`,
      acoes: { bloquear: !encerrado && !bloqueei, desbloquear: !encerrado && bloqueei, silenciar: false, denunciar: conversa.some((m) => !m.minha) },
      pessoa: { id: outro.usuarioId, nome: outro.nomeCompleto, apelido: outro.apelido, avatar: outro.avatar },
    };
  }

  if (!membro.participaSorteio) return null;
  const lado = alvo.lado;
  const paraQuem = lado === 'para-quem-tirei';
  const par = await quemEuTirei(grupoId, usuarioId);
  const semAcoes = { bloquear: false, desbloquear: false, silenciar: false, denunciar: false };
  if (!par) {
    return {
      alvo,
      titulo: paraQuem ? QUEM_VOCE_TIROU : SEU_AMIGO_SECRETO,
      anonima: true,
      grupoNome: grupo.nome,
      nomeDoOutro: paraQuem ? QUEM_VOCE_TIROU : SEU_AMIGO_SECRETO,
      explicacao: 'Pergunte o tamanho, a cor, o que a pessoa já tem. Ninguém vê o seu nome, nem quem organiza.',
      alerta: null,
      trocar: null,
      lembrete: null,
      mensagens: [],
      podeEscrever: false,
      aviso: 'As conversas anônimas abrem depois do sorteio.',
      placeholder: '',
      acoes: semAcoes,
      pessoa: null,
    };
  }
  let apelidoTirado: string | null = null;
  if (par.revelado) {
    const [p] = await sql<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${par.presenteadoId}`;
    apelidoTirado = p?.apelido ?? null;
  }
  const [conversa, silenciada] = await Promise.all([
    lerConversa(grupoId, usuarioId, lado),
    paraQuem ? Promise.resolve(false) : conversaSilenciada(grupoId, usuarioId),
  ]);
  await marcarConversaComoLida(grupoId, usuarioId, lado);
  const mensagens = conversa ?? [];
  const nome = paraQuem ? (apelidoTirado ?? QUEM_VOCE_TIROU) : SEU_AMIGO_SECRETO;
  return {
    alvo,
    titulo: nome,
    anonima: true,
    grupoNome: grupo.nome,
    nomeDoOutro: nome,
    explicacao: paraQuem
      ? `${apelidoTirado ?? 'A pessoa'} vê "Seu amigo secreto" no lugar do seu nome.`
      : 'Você não sabe quem é, e a pessoa sabe que é você. Responda à vontade.',
    alerta: paraQuem && !par.revelado
      ? { texto: 'Veja quem você tirou primeiro para saber com quem está falando.', link: { alvo: null, href: rota.quemTirei(grupoId), texto: 'Ver quem eu tirei' } }
      : null,
    trocar: paraQuem && par.revelado && !encerrado
      ? { alvo: { tipo: 'privada', grupoId, membroId: par.presenteadoId }, texto: 'Mandar com meu nome' }
      : null,
    lembrete: LEMBRETE_REFAZER,
    mensagens: paraMensagens(mensagens),
    podeEscrever: !encerrado && !(paraQuem && !par.revelado),
    aviso: encerrado ? SO_LEITURA : silenciada ? 'Você silenciou esta conversa. Seu amigo secreto não consegue mais te escrever.' : null,
    placeholder: paraQuem ? `Escrever para ${apelidoTirado ?? 'quem você tirou'}` : 'Responder ao seu amigo secreto',
    acoes: { ...semAcoes, silenciar: !paraQuem && !silenciada && !encerrado, denunciar: !paraQuem && mensagens.some((m) => !m.minha) },
    // A conversa anônima nunca leva o avatar de ninguém (RF-256), nem depois de abrir a porta.
    pessoa: null,
  };
}

/**
 * Para a nova mensagem da janela do chat: os grupos não encerrados, cada um com as conversas
 * anônimas (se há sorteio) e as outras pessoas, na mesma ordem para todo mundo, com quantas
 * mensagens novas cada conversa com nome tem. A linha de quem a pessoa tirou não muda: só a
 * opção anônima, que só quem tirou vê, leva o nome depois de abrir a porta.
 */
export async function opcoesDeNovaMensagem(usuarioId: string): Promise<GrupoDaNovaMensagem[]> {
  const meus = (await listarMeusGrupos(usuarioId)).filter((g) => g.status !== 'encerrado' && g.situacao === 'normal');
  return Promise.all(
    meus.map(async (g) => {
      const contatos = await listarContatos(g.id, usuarioId);
      const opcoes: OpcaoDeConversa[] = [];
      if (g.participo && g.revelei !== null) {
        opcoes.push({
          alvo: { tipo: 'anonima', grupoId: g.id, lado: 'para-quem-tirei' },
          titulo: g.revelei && g.tirei ? g.tirei : QUEM_VOCE_TIROU,
          detalhe: g.revelei ? 'Você aparece como Seu amigo secreto' : 'Veja quem você tirou para saber quem é',
          pessoa: null,
        });
        opcoes.push({ alvo: { tipo: 'anonima', grupoId: g.id, lado: 'de-quem-me-tirou' }, titulo: SEU_AMIGO_SECRETO, detalhe: 'Quem tirou você', pessoa: null });
      }
      for (const c of contatos) {
        opcoes.push({
          alvo: { tipo: 'privada', grupoId: g.id, membroId: c.usuarioId },
          titulo: c.apelido,
          detalhe: c.novas > 0 ? `Com o seu nome, ${c.novas === 1 ? '1 mensagem nova' : `${c.novas} mensagens novas`}` : null,
          pessoa: { id: c.usuarioId, nome: c.nomeCompleto, apelido: c.apelido, avatar: c.avatar },
        });
      }
      return { grupoId: g.id, nome: g.nome, opcoes, anonimasDepois: g.participo && g.revelei === null && g.status === 'aberto' };
    }),
  );
}
