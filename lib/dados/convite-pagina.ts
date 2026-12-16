import 'server-only';
import { cache } from 'react';
import { buscarGrupoPorCodigo } from '@/lib/dados/convites';

/** Uma consulta por requisição, para a página e os metadados. */
export const grupoDoConvite = cache(buscarGrupoPorCodigo);
