/**
 * Avisos no navegador (Web Push): o que aparece na notificação do aparelho.
 *
 * A notificação aparece na tela bloqueada, à vista de quem estiver perto. Por isso o texto
 * é sempre genérico: diz o grupo e que tem novidade. Nunca traz o nome de quem a pessoa
 * tirou, nunca quem escreveu uma mensagem anônima, nunca o texto de mensagem nenhuma. O
 * conteúdo enviado também não leva id de pessoa: só título, frase, um caminho relativo do
 * site e uma etiqueta para agrupar (por grupo ou por conversa).
 *
 * Módulo puro: usado pelo servidor (lib/push.ts) e pelos testes unitários.
 */
import type { TipoAviso } from '@/lib/dados/avisos';
import { rota } from '@/lib/rotas';

/** O conteúdo que vai cifrado para o serviço de push e que o public/sw.js mostra. */
export type NotificacaoPush = {
  titulo: string;
  corpo: string;
  /** Caminho relativo do site, aberto no clique. */
  url: string;
  /** Agrupa: uma notificação nova com a mesma etiqueta substitui a anterior. */
  tag: string;
};

export type AvisoParaPush = {
  tipo: TipoAviso;
  grupoId: string | null;
  dados: Record<string, string | number | null>;
};

/**
 * Cookie de 10 minutos, lido pelo navegador: a pessoa acabou de entrar num grupo, e esse é
 * um bom momento para o convite de ligar os avisos.
 */
export const COOKIE_MOMENTO_DO_CONVITE = 'convidar_avisos';

const TITULO = 'Amigos de Sorte';
const TAMANHO_DO_NOME = 40;

function nomeDoGrupo(nome: unknown): string | null {
  if (typeof nome !== 'string') return null;
  const limpo = nome.replace(/\s+/g, ' ').trim();
  if (!limpo) return null;
  return limpo.length > TAMANHO_DO_NOME ? `${limpo.slice(0, TAMANHO_DO_NOME - 1).trimEnd()}…` : limpo;
}

function noGrupo(nome: unknown): string {
  const g = nomeDoGrupo(nome);
  return g ? ` no grupo ${g}` : '';
}

/**
 * Para onde cada aviso leva. Só caminhos sem id de pessoa: o do grupo, a porta, a lista,
 * o Kids, ou a tela de avisos. As mensagens têm notificação própria (abaixo), por isso
 * os dois tipos de mensagem não saem por aqui.
 */
const DESTINO: Record<TipoAviso, ((grupoId: string) => string) | 'avisos' | 'mensagem' | 'fale-conosco' | 'auditoria'> = {
  membro_entrou: rota.grupo,
  grupo_cheio: rota.grupo,
  sorteio_feito: rota.quemTirei,
  sorteio_refeito: rota.quemTirei,
  sorteio_desfeito: rota.grupo,
  mensagem_anonima: 'mensagem',
  mensagem_privada: 'mensagem',
  removido: 'avisos',
  organizacao_transferida: rota.grupo,
  grupo_excluido: 'avisos',
  // O aviso guarda o código do convite; a notificação não leva código: abre os avisos.
  grupo_reaberto: 'avisos',
  lembrete_lista: rota.listaDeDesejos,
  lembrete_sortear: rota.grupo,
  lembrete_porta: rota.quemTirei,
  lembrete_troca: rota.grupo,
  conta_restrita: 'avisos',
  conta_bloqueada: 'avisos',
  conta_desbloqueada: 'avisos',
  conta_reativada: 'avisos',
  alerta_administracao: 'auditoria',
  atendimento_respondido: 'fale-conosco',
  kids_ligado: rota.amigosKids,
  kids_desligado: rota.grupo,
  // O convite se responde nos avisos (Aceitar e Recusar); a resposta leva ao Amigos Kids.
  kids_convite_responsavel: 'avisos',
  kids_convite_aceito: rota.amigosKids,
  kids_convite_recusado: rota.amigosKids,
  kids_sorteio_feito: rota.amigosKids,
  kids_sorteio_refeito: rota.amigosKids,
  kids_sorteio_desfeito: rota.amigosKids,
  kids_crianca_removida: rota.amigosKids,
  todos_entraram: rota.grupo,
  mural_post: rota.mural,
  mural_mencao: rota.mural,
  mural_comentario: rota.mural,
  mural_curtida: rota.mural,
  mural_fixado: rota.mural,
  // Spec 0003, seção 16: bloquear e suspender levam à página que explica; o resto, ao grupo.
  grupo_bloqueado: rota.avisoDoGrupo,
  grupo_desbloqueado: rota.grupo,
  grupo_suspenso: rota.avisoDoGrupo,
  grupo_reativado: rota.grupo,
};

/** Todos os tipos de aviso, para os testes conferirem um a um. */
export const TIPOS_DE_AVISO = Object.keys(DESTINO) as TipoAviso[];

/**
 * Mural (spec 0006, RN-261): genérico, sem nome de quem postou e sem o texto do post.
 */
function corpoDoMural(tipo: TipoAviso, g: string | null): string {
  if (tipo === 'mural_mencao') return g ? `Marcaram você no mural de ${g}.` : 'Marcaram você no mural.';
  return g ? `Novidade no mural de ${g}.` : 'Novidade no mural.';
}

/**
 * A notificação de um aviso gravado em `notificacoes`.
 *
 * @returns null para os avisos de mensagem, que saem por `notificacaoDeMensagem*`.
 */
export function notificacaoDoAviso(a: AvisoParaPush): NotificacaoPush | null {
  const destino = DESTINO[a.tipo];
  if (destino === 'mensagem') return null;
  let url: string;
  if (destino === 'avisos') url = rota.avisos();
  else if (destino === 'fale-conosco') url = rota.faleConosco();
  else if (destino === 'auditoria') url = rota.adminAuditoria();
  else url = a.grupoId ? destino(a.grupoId) : rota.avisos();

  const g = nomeDoGrupo(a.dados.grupo);
  const corpo = a.tipo.startsWith('mural_')
    ? corpoDoMural(a.tipo, g)
    : a.tipo === 'atendimento_respondido'
    ? 'Tem resposta para o seu atendimento.'
    : a.tipo.startsWith('conta_')
      ? 'Novidade na sua conta.'
      : a.tipo === 'alerta_administracao'
        ? 'Novidade na administração.'
        : g ? `Novidade no grupo ${g}.` : 'Tem novidade para você.';
  return { titulo: TITULO, corpo, url, tag: a.grupoId ? `grupo-${a.grupoId}` : 'conta' };
}

/**
 * Mensagem anônima nova. `lado` é a conversa de quem RECEBE: em "de-quem-me-tirou" quem
 * escreveu foi o amigo secreto; em "para-quem-tirei", a pessoa tirada. Nenhum dos dois
 * lados ganha nome na notificação: na tela bloqueada, o nome de quem a pessoa tirou
 * entregaria o par a quem estiver olhando.
 */
export function notificacaoDeMensagemAnonima(m: { grupoId: string; grupo: string | null; lado: 'para-quem-tirei' | 'de-quem-me-tirou' }): NotificacaoPush {
  return m.lado === 'de-quem-me-tirou'
    ? { titulo: TITULO, corpo: `Mensagem nova do seu amigo secreto${noGrupo(m.grupo)}.`, url: rota.deQuemMeTirou(m.grupoId), tag: `anonima-${m.grupoId}-recebida` }
    : { titulo: TITULO, corpo: `Resposta nova de quem você tirou${noGrupo(m.grupo)}.`, url: rota.paraQuemTirei(m.grupoId), tag: `anonima-${m.grupoId}-resposta` };
}

/** Mensagem com nome nova. O apelido aparece porque a conversa já é com nome. */
export function notificacaoDeMensagemPrivada(m: { grupoId: string; grupo: string | null; apelido: string | null }): NotificacaoPush {
  const apelido = typeof m.apelido === 'string' ? m.apelido.replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  return {
    titulo: TITULO,
    corpo: apelido ? `Mensagem nova de ${apelido}${noGrupo(m.grupo)}.` : `Mensagem nova${noGrupo(m.grupo)}.`,
    url: rota.mensagens(m.grupoId),
    tag: `privada-${m.grupoId}`,
  };
}

/**
 * Serviços de push dos navegadores. O servidor só envia para estes endereços: sem a
 * lista, quem se inscrevesse com um endereço qualquer faria o servidor chamar esse
 * endereço (SSRF).
 */
const SERVICOS_DE_PUSH = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  // O Chrome também entrega endereços do FCM em hosts como jmt17.google.com.
  'google.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'push.apple.com',
  'notify.windows.com',
];

/** O endereço da inscrição é de um serviço de push conhecido, em https? */
export function enderecoDePushAceito(endpoint: string): boolean {
  let u: URL;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false;
  const host = u.hostname.toLowerCase();
  return SERVICOS_DE_PUSH.some((s) => host === s || host.endsWith(`.${s}`));
}

/** Resumo curto do navegador, para a pessoa reconhecer o aparelho ("Chrome no Android"). */
export function resumirNavegador(ua: string | null | undefined): string | null {
  if (!ua) return null;
  const navegador = /Edg\//.test(ua) ? 'Edge'
    : /SamsungBrowser\//.test(ua) ? 'Samsung Internet'
      : /OPR\//.test(ua) ? 'Opera'
        : /Firefox\//.test(ua) ? 'Firefox'
          : /Chrome\//.test(ua) ? 'Chrome'
            : /Safari\//.test(ua) ? 'Safari'
              : 'Navegador';
  const sistema = /Android/.test(ua) ? 'Android'
    : /iPhone|iPad|iPod/.test(ua) ? 'iPhone ou iPad'
      : /Windows/.test(ua) ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua) ? 'Mac'
          : /Linux/.test(ua) ? 'Linux'
            : null;
  return (sistema ? `${navegador} no ${sistema}` : navegador).slice(0, 80);
}
