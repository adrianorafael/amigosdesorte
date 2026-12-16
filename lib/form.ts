/** Leitura segura de campos de FormData. */
import { ehUuid } from '@/lib/acesso';

export function texto(dados: FormData, campo: string): string {
  const v = dados.get(campo);
  return typeof v === 'string' ? v : '';
}

export function uuidDe(dados: FormData, campo: string): string | null {
  const v = texto(dados, campo);
  return ehUuid(v) ? v : null;
}
