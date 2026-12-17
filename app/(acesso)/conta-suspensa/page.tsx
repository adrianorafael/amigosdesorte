import { permanentRedirect } from 'next/navigation';
import { rota } from '@/lib/rotas';

/**
 * Endereço antigo (spec 0003, fatia 1). Desde a seção 15, quem não acessa o site está com a
 * conta bloqueada; a página mora em /conta-bloqueada.
 */
export default function ContaSuspensa() {
  permanentRedirect(rota.contaBloqueada());
}
