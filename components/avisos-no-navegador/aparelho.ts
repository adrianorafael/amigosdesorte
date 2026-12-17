/**
 * Avisos no navegador, do lado do aparelho: o que ele suporta, o estado da permissão e da
 * inscrição, e os passos de ligar e desligar. Só roda no navegador (componentes 'use client').
 *
 * A permissão do navegador só é pedida em `ligar()`, que só roda num clique da pessoa.
 */
import { avisosLigadosNesteAparelho, desligarAvisosNoNavegador, ligarAvisosNoNavegador } from '@/actions/avisos-no-navegador';

export type EstadoNoAparelho = 'nao-suportado' | 'instalar-no-iphone' | 'bloqueado' | 'ligado' | 'desligado';
export type DesfechoAoLigar = 'ligado' | 'bloqueado' | 'cancelado' | 'erro';

/** O convite foi dispensado neste aparelho ("Agora não"). */
export const CHAVE_CONVITE_DISPENSADO = 'amigos:avisos-no-navegador:dispensado';
/** A pessoa desligou os avisos neste aparelho em Minha conta: o site não religa sozinho. */
const CHAVE_DESLIGADO_PELA_PESSOA = 'amigos:avisos-no-navegador:desligado';
/** Evento que outras partes da tela disparam num bom momento para o convite. */
export const EVENTO_MOMENTO_DO_CONVITE = 'amigos:momento-avisos-no-navegador';

/** Pede o convite (por exemplo, ao abrir o painel de mensagens). */
export function pedirConviteDeAvisos(): void {
  window.dispatchEvent(new Event(EVENTO_MOMENTO_DO_CONVITE));
}

function suporta(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** iPhone ou iPad (o iPad novo se apresenta como Mac com toque). */
function ehIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function abertoDaTelaDeInicio(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

async function inscricaoDoNavegador(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration('/');
  return registro ? registro.pushManager.getSubscription() : null;
}

/** Como está este aparelho para quem está logado. */
export async function lerEstado(): Promise<EstadoNoAparelho> {
  if (!suporta()) return ehIos() && !abertoDaTelaDeInicio() ? 'instalar-no-iphone' : 'nao-suportado';
  if (Notification.permission === 'denied') return 'bloqueado';
  if (Notification.permission !== 'granted') return 'desligado';
  const inscricao = await inscricaoDoNavegador();
  if (!inscricao) return 'desligado';
  return (await avisosLigadosNesteAparelho(inscricao.endpoint)) ? 'ligado' : 'desligado';
}

function chaveEmBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length));
  for (let i = 0; i < bruto.length; i += 1) bytes[i] = bruto.charCodeAt(i);
  return bytes;
}

function mesmaChave(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  return x.every((v, i) => v === b[i]);
}

/** Pede a permissão (só aqui), inscreve o aparelho e grava no servidor. */
export async function ligar(chavePublica: string): Promise<DesfechoAoLigar> {
  if (!suporta()) return 'erro';
  const permissao = await Notification.requestPermission();
  if (permissao === 'denied') return 'bloqueado';
  if (permissao !== 'granted') return 'cancelado';
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
    const registro = await navigator.serviceWorker.ready;
    const chave = chaveEmBytes(chavePublica);
    let inscricao = await registro.pushManager.getSubscription();
    // Chave trocada no servidor: a inscrição antiga não recebe mais.
    if (inscricao && !mesmaChave(inscricao.options.applicationServerKey, chave)) {
      await inscricao.unsubscribe();
      inscricao = null;
    }
    inscricao ??= await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    const r = await ligarAvisosNoNavegador(inscricao.toJSON());
    if (r.ok) guardarDesligadoPelaPessoa(false);
    return r.ok ? 'ligado' : 'erro';
  } catch {
    return 'erro';
  }
}

/** Para de receber neste aparelho: apaga no servidor e cancela a inscrição do navegador. */
export async function desligar(): Promise<void> {
  guardarDesligadoPelaPessoa(true);
  const inscricao = await inscricaoDoNavegador();
  if (!inscricao) return;
  await desligarAvisosNoNavegador(inscricao.endpoint);
  await inscricao.unsubscribe();
}

export function conviteDispensado(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_CONVITE_DISPENSADO) !== null;
  } catch {
    return false;
  }
}

export function dispensarConvite(): void {
  try {
    window.localStorage.setItem(CHAVE_CONVITE_DISPENSADO, new Date().toISOString());
  } catch {
    // Sem localStorage (modo privado antigo): o convite pode voltar, sem problema.
  }
}

function guardarDesligadoPelaPessoa(sim: boolean): void {
  try {
    if (sim) window.localStorage.setItem(CHAVE_DESLIGADO_PELA_PESSOA, '1');
    else window.localStorage.removeItem(CHAVE_DESLIGADO_PELA_PESSOA);
  } catch {
    // Sem localStorage: só não dá para lembrar a escolha.
  }
}

function desligadoPelaPessoa(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_DESLIGADO_PELA_PESSOA) !== null;
  } catch {
    return false;
  }
}

/**
 * Permissão já dada no navegador (por exemplo, nas configurações do site) e aparelho ainda
 * não inscrito: inscreve sem perguntar nada, porque a pessoa já disse sim ao navegador. Não
 * faz nada se ela desligou os avisos em Minha conta. Devolve true se o aparelho ficou ligado.
 */
export async function sincronizarComPermissaoDada(chavePublica: string): Promise<boolean> {
  if (!suporta() || Notification.permission !== 'granted' || desligadoPelaPessoa()) return false;
  if ((await lerEstado()) === 'ligado') return true;
  return (await ligar(chavePublica)) === 'ligado';
}
