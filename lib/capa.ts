/**
 * Foto de capa (RN-14): confere o tipo pelos bytes, gira pelo EXIF, recorta
 * 960 por 960, converte para WebP e remove todos os metadados (GPS).
 */
import 'server-only';
import sharp from 'sharp';

export const TAMANHO_MAXIMO = 2 * 1024 * 1024;

export function tipoPelosBytes(b: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  return null;
}

export type CapaProcessada = { ok: true; webp: Buffer } | { ok: false; erro: string };

export async function processarCapa(arquivo: File): Promise<CapaProcessada> {
  if (arquivo.size === 0) return { ok: false, erro: 'O arquivo da foto está vazio.' };
  if (arquivo.size > TAMANHO_MAXIMO) return { ok: false, erro: 'A foto passa de 2 MB. Escolha uma menor.' };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  if (!tipoPelosBytes(bytes)) return { ok: false, erro: 'Use uma foto em JPEG, PNG ou WebP.' };
  try {
    // .rotate() sem argumento aplica o EXIF; sem .keepMetadata() a saída não leva metadado nenhum.
    const webp = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(960, 960, { fit: 'cover', position: sharp.strategy.attention })
      .webp({ quality: 78 })
      .toBuffer();
    return { ok: true, webp };
  } catch {
    return { ok: false, erro: 'Não conseguimos ler essa foto. Tente outra.' };
  }
}
