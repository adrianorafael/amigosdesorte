/**
 * Cifra do texto das mensagens anônimas (spec 0001, RN-34): AES-256-GCM, IV
 * aleatório de 12 bytes por mensagem, gravado como `v1.iv.tag.texto` em base64.
 * A chave tem 32 bytes e vem de CHAVE_CIFRA_MENSAGENS. Nunca registre o texto.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSAO = 'v1';

function chaveDe(chaveBase64: string): Buffer {
  const chave = Buffer.from(chaveBase64, 'base64');
  if (chave.length !== 32) throw new Error('Chave de cifra inválida.');
  return chave;
}

/** Cifra um texto. */
export function cifrar(texto: string, chaveBase64: string): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', chaveDe(chaveBase64), iv);
  const corpo = Buffer.concat([cifrador.update(texto, 'utf8'), cifrador.final()]);
  const tag = cifrador.getAuthTag();
  return [VERSAO, iv.toString('base64'), tag.toString('base64'), corpo.toString('base64')].join('.');
}

/**
 * Decifra um texto gravado por `cifrar`.
 *
 * @throws Error se o formato, a chave ou a etiqueta de autenticação não conferirem.
 */
export function decifrar(gravado: string, chaveBase64: string): string {
  const partes = gravado.split('.');
  if (partes.length !== 4 || partes[0] !== VERSAO) throw new Error('Formato de mensagem desconhecido.');
  const [, iv, tag, corpo] = partes as [string, string, string, string];
  const decifrador = createDecipheriv('aes-256-gcm', chaveDe(chaveBase64), Buffer.from(iv, 'base64'));
  decifrador.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([decifrador.update(Buffer.from(corpo, 'base64')), decifrador.final()]).toString('utf8');
}
