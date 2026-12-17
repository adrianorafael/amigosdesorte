import { permanentRedirect } from 'next/navigation';
import { rota } from '@/lib/rotas';

/** A fila de denúncias virou o filtro Denúncias de Atendimentos (spec 0003, fatia 1b). */
export default function Denuncias() {
  permanentRedirect(rota.atendimentosFiltro('denuncias', 'abertos'));
}
