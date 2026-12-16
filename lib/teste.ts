import 'server-only';
import { env, emProducao } from '@/lib/env';

/** /entrar-de-teste existe só no local e no preview, e só com LOGIN_DE_TESTE=ligado. */
export function loginDeTesteLigado(): boolean {
  return !emProducao && env.LOGIN_DE_TESTE === 'ligado';
}
